const navigationMotion = `
  (() => {
    const home = "/blueprint";
    const work = "/blueprint/work";
    const sections = [home, work, home + "/services", home + "/about", home + "/pricing", "/live", "/start"];
    const mainIds = ["home-main", "work-main", "services-main", "about-main", "pricing-main", "studio-main", "studio-main"];
    const svgNamespace = "http://www.w3.org/2000/svg";
    const sweepDuration = 420;
    const layerDelay = 48;

    function sweepPath(progress) {
      const eased = progress * progress * (3 - 2 * progress);
      const fast = 102 * Math.sin(eased * Math.PI / 2);
      const slow = 102 * eased;
      // Alternating speeds give the four points a rolling edge.
      return 'M ' + fast + ' 0 C ' + fast + ' 17 ' + slow + ' 17 ' + slow +
        ' 33 C ' + slow + ' 50 ' + fast + ' 50 ' + fast +
        ' 67 C ' + fast + ' 83 ' + slow + ' 83 ' + slow + ' 100 H 102 V 0 Z';
    }

    function verticalPath(progress) {
      const smooth = 102 * progress * progress * (3 - 2 * progress);
      const quick = 102 * (1 - (1 - progress) ** 3);
      return 'M 0 ' + smooth + ' C 50 ' + smooth + ' 50 ' + quick +
        ' 100 ' + quick + ' V 102 H 0 Z';
    }

    const returnDelays = [0, .17, .06, .13];
    function returnPath(progress) {
      const points = returnDelays.map(delay => {
        const t = Math.min(1, Math.max(0, (progress - delay) / (1 - delay)));
        return 102 * (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
      });
      return 'M 0 ' + points[0] + ' C 17 ' + points[0] + ' 17 ' + points[1] +
        ' 33 ' + points[1] + ' C 50 ' + points[1] + ' 50 ' + points[2] +
        ' 67 ' + points[2] + ' C 83 ' + points[2] + ' 83 ' + points[3] +
        ' 100 ' + points[3] + ' V 102 H 0 Z';
    }

    function revealPage(activation = window.navigation?.activation) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const navigationType = activation?.navigationType ??
        performance.getEntriesByType("navigation")[0]?.type;
      if (navigationType === "reload") return;

      const previousUrl = activation?.from?.url || document.referrer;
      if (!previousUrl) return;
      const previous = new URL(previousUrl);
      if (previous.origin !== location.origin) return;

      const from = sections.indexOf(previous.pathname);
      const to = sections.indexOf(location.pathname);
      if (from < 0 || to < 0 || from === to) return;

      const main = document.getElementById(mainIds[to]);
      if (!main) return;
      const returning = from >= 5;
      const vertical = returning || to >= 5;
      const pathAt = returning ? returnPath : vertical ? verticalPath : sweepPath;
      const duration = returning ? 590 : sweepDuration;
      const delay = vertical ? 75 : layerDelay;

      const overlay = document.createElementNS(svgNamespace, "svg");
      overlay.setAttribute("viewBox", "0 0 100 100");
      overlay.setAttribute("preserveAspectRatio", "none");
      overlay.setAttribute("aria-hidden", "true");
      overlay.classList.add("dofida-page-sweep");
      overlay.style.top = Math.max(0, main.getBoundingClientRect().top) + "px";
      overlay.style.height = "calc(100% - " + overlay.style.top + ")";
      if (returning) overlay.style.transform = "scaleY(-1)";
      if (!vertical && to > from) overlay.style.transform = "scaleX(-1)";

      const layers = ["#21182b", "#b79acb", "#f4f0e8"].map(color => {
        const path = document.createElementNS(svgNamespace, "path");
        path.setAttribute("fill", color);
        path.setAttribute("d", pathAt(0));
        overlay.append(path);
        return path;
      });
      document.body.append(overlay);

      const start = performance.now();
      const end = duration + delay * (layers.length - 1);
      let frame;
      function removeOverlay() {
        cancelAnimationFrame(frame);
        overlay.remove();
        removeEventListener("pagehide", removeOverlay);
      }
      function draw(now) {
        const elapsed = now - start;
        if (elapsed >= end) {
          removeOverlay();
          return;
        }
        layers.forEach((path, index) => {
          const progress = (elapsed - delay * (layers.length - 1 - index)) / duration;
          path.setAttribute("d", pathAt(Math.min(1, Math.max(0, progress))));
        });
        frame = requestAnimationFrame(draw);
      }
      addEventListener("pagehide", removeOverlay, { once: true });
      frame = requestAnimationFrame(draw);
    }

    function configureTransition(event, activation) {
      const transition = event.viewTransition;
      if (!transition) return;

      // Native navigation can continue even when snapshot capture is cancelled.
      // Handle the rejected readiness promise before the dev overlay reports it.
      transition.ready.catch(() => {});
      if (!activation?.from || !activation.entry) {
        transition.skipTransition();
        return;
      }

      const from = new URL(activation.from.url).pathname;
      const to = new URL(activation.entry.url).pathname;
      if (!(from === home && to.startsWith(work + "/")) &&
          !(to === home && from.startsWith(work + "/"))) {
        transition.skipTransition();
      }
    }

    addEventListener("pageswap", event => configureTransition(event, event.activation));
    addEventListener("pagereveal", event => configureTransition(event, window.navigation?.activation));
    document.addEventListener("DOMContentLoaded", () => revealPage(), { once: true });
    addEventListener("pageshow", event => {
      if (event.persisted) revealPage();
    });
  })();
`;

export default function NavigationMotion() {
  return <script dangerouslySetInnerHTML={{ __html: navigationMotion }} />;
}
