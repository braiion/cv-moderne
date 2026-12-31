declare global {
  interface Window {
    /** The 3D files asked for by the page itself, each taken once by the scene. */
    showroomFiles?: {
      requests: Map<string, Promise<Response>>;
      stop: AbortController;
      /** Shows how far the scene is, from 0 to 1. It never goes back. */
      show: (ratio: number) => void;
    };
  }
}

interface SceneStartProps {
  files: readonly { url: string; size: number }[];
}

/** The downloads count for most of the way. The scene goes through the rest while it gets ready (see scene.ts). */
const FILES_SHARE = 0.6;

/**
 * Where the 3D scene can run, gives the page its final layout before any stage below exists, so that nothing moves when
 * the scene arrives, and asks for the 3D files without waiting for React. Without JavaScript or WebGL, in a browser that
 * cannot unpack the files, or when the visitor asks for less data, the flat page stays and none of these files is downloaded.
 *
 * Its place is right after the welcome: the browser runs it only once the styles are there, and reads nothing beyond it
 * until then. The first screen is thus ready to be painted.
 * The script downloads the files itself: after a <link rel="preload">, Safari downloads them a second time for fetch().
 */
const start = ({ files }: SceneStartProps) => `{
  const root = document.currentScript.closest(".showroom");
  if (window.WebGL2RenderingContext && window.DecompressionStream && !navigator.connection?.saveData) {
    root.dataset.scene = "wait";
    const files = ${JSON.stringify(files)}, requests = new Map(), stop = new AbortController();
    const expected = files.reduce((total, { size }) => total + size, 0);
    // Respond to a scroll even before React and three.js arrive.
    const earlyScroll = () => {
      root.toggleAttribute("data-scrolled", window.scrollY > 0);
      root.toggleAttribute("data-early", window.scrollY > 8);
      root.toggleAttribute("data-away", window.scrollY > 72);
    };
    earlyScroll();
    window.addEventListener("scroll", earlyScroll, { passive: true, signal: stop.signal });
    const percent = root.querySelector(".showroom__percent");
    let received = 0, shown = 0;
    const show = (ratio) => {
      shown = Math.min(1, Math.max(shown, ratio));
      root.style.setProperty("--load", shown);
      if (percent) percent.textContent = Math.floor(shown * 100) + "%";
    };
    const load = async (url) => {
      const response = await fetch(url, { priority: "low", signal: stop.signal });
      const reader = response.body.getReader(), pieces = [];
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        pieces.push(read.value);
        received += read.value.length;
        show(${FILES_SHARE} * Math.min(1, received / expected));
      }
      return new Response(new Blob(pieces), response);
    };
    for (const { url } of files) {
      const request = load(url);
      request.catch(() => {});
      requests.set(url, request);
    }
    window.showroomFiles = { requests, stop, show };
    // On a phone, holding every picture still at the top of the window would delay the first image: it is done right after.
    requestAnimationFrame(() => setTimeout(() => { root.dataset.held = ""; }));
  }
}`;

export default function SceneStart(props: SceneStartProps) {
  return <script dangerouslySetInnerHTML={{ __html: start(props) }} />;
}
