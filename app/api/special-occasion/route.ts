import { anthropicClient } from '@/lib/anthropic';
import { recordUsage } from '@/lib/usage';
import { NextRequest, NextResponse } from 'next/server';
import { requireUser, getAnthropicKey } from '@/lib/auth';
import { getSettings, getSpecialOccasions, saveSpecialOccasion, replaceSpecialOccasion } from '@/lib/db';
import { buildSpecialOccasionPrompt, DaySchedule } from '@/lib/claude';

// Measured: a menu for 8 takes ~36s of streaming on a warm, direct connection,
// before getSettings and the DB write. At the old 60s ceiling there was almost
// no headroom — Vercel killed the function mid-stream and the client, which
// waits for the stream to close, hung with a spinner and no error.
export const maxDuration = 300;

// When no title is given, fall back to the user's own first line rather than
// letting the model name the event.
export function occasionFallbackTitle(occasion: string) {
  const first = (occasion || '').trim().split(/[\n.!?]/)[0].trim();
  if (!first) return 'Special occasion';
  return first.length > 70 ? `${first.slice(0, 70).trimEnd()}…` : first;
}

export async function GET() {
  const { user, error } = await requireUser('special-occasion');
  if (error) return error;
  const events = await getSpecialOccasions(user!.id);
  return NextResponse.json(events);
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser('special-occasion');
  if (error) return error;

  const { occasion, title, guests, servingTime, cuisineTheme, dietaryNotes, mustHaveDishes,
          eventDate, prepStartDate, daySchedules, eventType, editId } = await req.json();

  if (!occasion?.trim()) {
    return new Response(JSON.stringify({ error: 'Occasion is required' }), { status: 400 });
  }

  const apiKey = getAnthropicKey();
  // Stage markers, written into the stream.
  //
  // This handler was hanging before it ever returned a Response: no headers,
  // no error, the client's fetch pending forever and the spinner stuck. From
  // outside, "the server never answered" is all you can see. Naming each
  // stage as it completes turns that into a specific line of code.
  const mark = (stage: string) => `__STAGE:${stage}__`;

  const settings = await getSettings(user!.id);

  const prompt = buildSpecialOccasionPrompt(
    occasion, guests || 0, servingTime || '',
    cuisineTheme || '', dietaryNotes || '', mustHaveDishes || '',
    (daySchedules as DaySchedule[]) || [],
    { restrictions: settings.restrictions || [], preferences: settings.preferences || [], language: (settings as any).language, eventType }
  );

  const client = anthropicClient({ apiKey });
  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  (async () => {
    let fullText = '';
    try {
      await writer.write(encoder.encode(mark('setup')));
      const anthropicStream = await client.messages.stream({
        model: 'claude-haiku-4-5',
        max_tokens: 4096,
        temperature: 1,
        messages: [{ role: 'user', content: prompt }],
      });
      for await (const chunk of anthropicStream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          fullText += chunk.delta.text;
          await writer.write(encoder.encode(chunk.delta.text));
        }
      }
      // Streaming calls bypass the usage-recording wrapper in anthropicClient
      // (it has to return the SDK's APIPromise untouched, see lib/anthropic.ts),
      // so the tokens are recorded here instead. Without this, every Special
      // Occasion menu would be free as far as the quota is concerned.
      try {
        const final = await anthropicStream.finalMessage();
        if (final?.usage) await recordUsage(final.model, final.usage);
      } catch { /* accounting must never break the feature */ }

      await writer.write(encoder.encode(mark('generated')));
      // Save to DB after streaming completes
      const jsonMatch = fullText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0].replace(/,\s*([}\]])/g, '$1'));
        // Every proposed dish starts selected; persist the planning inputs so the
        // finalize step can rebuild the timeline for the chosen dishes.
        result.menu = Array.isArray(result.menu) ? result.menu.map((m: any) => ({ ...m, selected: true })) : [];
        // The title is the user's to choose. If they left it blank, use their own
        // words rather than inventing a name for their event.
        result.occasionTitle = title?.trim() || occasionFallbackTitle(occasion);
        result.eventType = eventType || 'served-dinner';
        result.planning = { prepStartDate: prepStartDate || '', daySchedules: daySchedules || [], cuisineTheme: cuisineTheme || '', dietaryNotes: dietaryNotes || '', mustHaveDishes: mustHaveDishes || '', eventDate: eventDate || '', servingTime: servingTime || '' };
        // Overwrite the existing occasion when regenerating after "Adjust details";
        // fall back to a fresh insert if the id isn't found / not owned.
        const replaced = editId
          ? await replaceSpecialOccasion(user!.id, Number(editId), occasion, guests || 0, servingTime || '', eventDate || '', result)
          : false;
        if (!replaced) {
          await saveSpecialOccasion(user!.id, occasion, guests || 0, servingTime || '', eventDate || '', result);
        }
        await writer.write(encoder.encode(mark('saved')));
      } else {
        await writer.write(encoder.encode(mark('no-json')));
      }
    } catch (e: any) {
      // try/finally with no catch left this as an unhandled rejection: the
      // stream closed with nothing in it, the client found no new occasion,
      // and the failure was invisible on both ends. Log it, and tell the
      // client something actually went wrong.
      console.error('[special-occasion] generation failed:', e?.message || e);
      try {
        await writer.write(encoder.encode('\n__ERROR__'));
      } catch { /* the stream may already be gone; the log above is the record */ }
    } finally {
      await writer.close();
    }
  })();

  return new Response(stream.readable, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
