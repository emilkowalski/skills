/**
 * A number that moves like a real thing. It can be grabbed or sent somewhere
 * else at any moment, and it keeps its speed when that happens.
 *
 *   const y = spring(0, (n) => (sheet.style.transform = `translateY(${n}px)`));
 *   y.to(300);              // go there
 *   y.to(0, 1200);          // go there, leaving at 1200 px/s
 *   y.set(n);               // follow a finger: be there now
 *   y.to(y.goal() + 10);    // the arrow keys: add to where it's going, or quick presses get lost
 *   drag(sheet, { start: () => ({ y: y.grab() }), … })
 *
 * `await y.to(n)` is true when it arrived, false if something else took over.
 */
function spring(value, draw, { duration = 0.35, bounce = 0 } = {}) {
  let speed = 0;
  let target = value;
  let frame = 0;
  let settle = null;
  let close = 0; // how near counts as there: a 400th of the way
  // Stiffness and damping from a duration and a bounce, as Apple does.
  const w = (2 * Math.PI) / duration;
  const k = w * w;
  const c = 2 * (1 - bounce) * w;

  function halt(arrived) {
    cancelAnimationFrame(frame);
    frame = 0;
    const done = settle;
    settle = null;
    done?.(arrived);
  }

  function run(before) {
    frame = requestAnimationFrame((now) => {
      // Small steps, so it's as smooth at 30fps as at 120.
      let left = Math.min(0.064, (now - before) / 1000);
      while (left > 0) {
        const dt = Math.min(left, 0.004);
        speed += (-k * (value - target) - c * speed) * dt;
        value += speed * dt;
        left -= dt;
      }
      if (Math.abs(value - target) < close && Math.abs(speed) < close * 20) {
        value = target;
        speed = 0;
        draw(value);
        return halt(true);
      }
      draw(value);
      run(now);
    });
  }

  draw(value);
  return {
    get: () => value,
    goal: () => target,
    /** Stops it where it is, and says where that is. */
    grab() {
      halt(false);
      speed = 0;
      return value;
    },
    set(n) {
      halt(false);
      speed = 0;
      value = target = n;
      draw(n);
    },
    to(n, velocity = speed) {
      halt(false);
      target = n;
      // Someone who asked for less motion gets the result, not the trip.
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        value = n;
        speed = 0;
        draw(n);
        return Promise.resolve(true);
      }
      speed = velocity;
      close =
        Math.max(Math.abs(target - value), Math.abs(speed) / 50) / 400 || 1e-4;
      return new Promise((resolve) => {
        settle = resolve;
        run(performance.now());
      });
    },
  };
}
