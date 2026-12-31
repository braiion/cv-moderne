"use client";

import { useEffect, useRef } from "react";

interface ShowroomSceneProps {
  label: string;
  loading: { progress: string; scrolling: string; ready: string; loaded: string };
  models: { carUrl: string; figureUrl: string; posesUrl: string };
}

/** Swaps the 3D layout for the flat one, whose sections have other heights: the title being read stays where it is. */
function showFlatPage(root: HTMLElement) {
  const reading = [...root.querySelectorAll("h1, h2, h3")]
    .filter((title) => title.getBoundingClientRect().top <= window.innerHeight * 0.75)
    .at(-1);
  const top = () => reading?.getBoundingClientRect().top ?? 0;
  const before = top();
  delete root.dataset.scene;
  // The 3D files still on their way are of no use any more.
  window.showroomFiles?.stop.abort();
  window.showroomFiles?.requests.clear();
  if (window.scrollY > 0) window.scrollBy({ top: top() - before, behavior: "instant" });
}

/**
 * Progressive enhancement: the server-rendered page is complete on its own. SceneStart sets `data-scene` to "wait" where
 * the scene can run: the page then has its final layout at once, with still pictures in place of the 3D. Once the scene
 * is ready, "on" only fades these pictures out (see globals.css). Any failure brings the flat page back.
 */
export default function ShowroomScene({ label, loading, models }: ShowroomSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = canvasRef.current?.closest(".showroom");
    if (!root) return;
    const update = () => {
      root.toggleAttribute("data-scrolled", window.scrollY > 0);
      root.toggleAttribute("data-away", window.scrollY > 72);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = canvas?.closest<HTMLElement>(".showroom");
    const cover = root?.querySelector<HTMLElement>("[data-cover]");
    const note = noteRef.current;
    if (!canvas || !cover || !note || !root?.dataset.scene) return;

    const controller = new AbortController();
    const { signal } = controller;

    // The graphics card may need half a second to open its first WebGL context: it draws the text and the picture before.
    // A page opened in a tab that nobody sees is not drawn: there is nothing to wait for.
    const pagePainted = new Promise<unknown>((resolve) => {
      if (document.hidden) resolve(null);
      document.addEventListener("visibilitychange", resolve, { once: true, signal });
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });

    Promise.all([import("@/lib/showroom/scene"), pagePainted])
      .then(([{ startShowroom }]) => startShowroom({
        ...models,
        canvas,
        cover,
        signal,
        sections: [...root.querySelectorAll<HTMLElement>("[data-stage]")],
        screens: [...root.querySelectorAll(".stage__shots")].map((shots) => {
          const [desktop, mobile] = [...shots.querySelectorAll("img")].map((image) => (
            { image, width: Number(image.getAttribute("width")), height: Number(image.getAttribute("height")) }
          ));
          return { desktop, mobile };
        }),
        onProgress: (ratio) => window.showroomFiles?.show(ratio),
        onReady: () => {
          root.dataset.scene = "on";
          // All models have been consumed. Retire the early scroll listener.
          window.showroomFiles?.stop.abort();
          const dismiss = () => { note.dataset.done = ""; };
          if (window.scrollY > 8) {
            const timer = window.setTimeout(dismiss, 2000);
            signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
          } else {
            window.addEventListener("scroll", dismiss, { once: true, signal });
          }
          // From here on the scene sets the opacity of the texts: they start from what was on screen.
          const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
          for (const text of root.querySelectorAll("[data-panel]")) text.animate([{ opacity: 1, offset: 0 }], duration);
        },
        onLost: () => {
          controller.abort();
          showFlatPage(root);
        },
      }))
      .catch((error: unknown) => {
        if (signal.aborted) return;
        console.warn("Showroom 3D unavailable, flat page shown instead:", error);
        controller.abort();
        showFlatPage(root);
      });

    return () => {
      controller.abort();
      if (root.dataset.scene) root.dataset.scene = "wait";
    };
  }, [models]);

  return (
    <>
      <canvas ref={canvasRef} className="showroom__scene" tabIndex={0} role="img" aria-label={label} />
      <p ref={noteRef} className="showroom__note" role="status">
        <span className="showroom__waiting">
          <span className="at-start">{loading.progress}</span>
          <span className="after-scroll">{loading.scrolling}</span>
          <span className="showroom__percent" aria-hidden="true" suppressHydrationWarning>0%</span>
        </span>
        <span className="showroom__ready">
          <span className="at-start">{loading.ready}</span>
          <span className="after-scroll">{loading.loaded}</span>
        </span>
      </p>
    </>
  );
}
