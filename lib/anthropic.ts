import Anthropic from '@anthropic-ai/sdk';
import { recordUsage } from './usage';

type ClientOptions = ConstructorParameters<typeof Anthropic>[0];

/**
 * The only place in this app that should construct an Anthropic client.
 *
 * Wraps messages.create() so every call is costed and written to ai_usage
 * against whoever requireUser() put in the ambient usage context. Constructing
 * `new Anthropic()` directly still works, it just spends money invisibly —
 * which is the thing this exists to prevent.
 *
 * The recording insert is awaited rather than fired-and-forgotten: on Vercel,
 * work still pending when the handler returns can be killed mid-flight, and a
 * dropped insert is spend we never see. One extra round-trip against a call
 * that already takes seconds is the right trade.
 */
export function anthropicClient(opts: ClientOptions): Anthropic {
  const client = new Anthropic(opts);
  const create = client.messages.create.bind(client.messages);

  (client.messages as unknown as Record<string, unknown>).create = (
    ...args: Parameters<typeof create>
  ) => {
    // Streaming calls go straight through, untouched.
    //
    // create() returns an APIPromise, not a plain Promise, and
    // messages.stream() calls it and then uses .withResponse() on the result.
    // Wrapping it in an async function returned a plain Promise and that
    // method vanished: "messages.create(...).withResponse is not a function".
    //
    // On Vercel it did not even surface as an error — the handler simply never
    // produced a chunk and never finished, so the request hung with no headers
    // and the UI sat on "Planning your menu…" forever. Special Occasion is the
    // only caller that streams, which is why it alone was broken.
    if ((args[0] as { stream?: boolean })?.stream) return create(...args);

    return (async () => {
      const result = await create(...args);
      // Non-streaming calls resolve to a Message carrying model + usage.
      if (result && typeof result === 'object' && 'usage' in result && 'model' in result) {
        const msg = result as { model: string; usage: Anthropic.Usage };
        await recordUsage(msg.model, msg.usage);
      }
      return result;
    })();
  };

  return client;
}
