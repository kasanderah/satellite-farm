// 画面按帧插值，农场按实际经过的时间前进。后台定时器被节流时，回来分批补算。
// 不用关页时间推算离线收入，只持久化本次会话确实已观察到的待算秒数。
export function sessionClock(advance, initial = 0) {
  let previous = null;
  let due = initial;
  return {
    get due() { return due; },
    tick(now, rate, paused) {
      const elapsed = previous == null ? 0 : Math.max(0, now - previous) / 1000;
      previous = now;
      if (paused) return;
      due += elapsed * rate;
      for (let n = 0; n < 20 && due > 1e-7; n++) {
        const slice = Math.min(30, due);
        advance(slice, rate);
        due -= slice;
      }
    },
  };
}
