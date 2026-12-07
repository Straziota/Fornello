'use client';

import { useEffect } from 'react';

// Marks <body> while any full-screen modal is open, so the sticky navbar can be
// taken out of the render tree entirely (see app/globals.css).
//
// Reference counted on purpose. More than one modal can be mounted at a time —
// a recipe card opened from inside the meal modal, for instance — and a naive
// add-on-mount/remove-on-unmount pair would clear the flag when the inner one
// closed, uncovering the navbar while the outer modal was still open. Worse,
// leaking the flag the other way would hide the navbar for the rest of the
// session, which is a more annoying bug than the one this fixes.
let openCount = 0;

export function useModalOpen() {
  useEffect(() => {
    openCount += 1;
    document.body.classList.add('modal-open');
    return () => {
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) document.body.classList.remove('modal-open');
    };
  }, []);
}
