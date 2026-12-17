// Both scenes use Shanghai survey coordinates. Keep the current frame drawable
// while the next neighbourhood downloads, including when a driver turns back.
export function raceScenery(home, loadWorld) {
  let active = home, world, preparing, returning, wanted = false, outside = false, closed = false;
  let lastPoint, lastStation, readyPoint, retryAt = 0, idleSince = 0;
  function change(next) {
    if (active !== next) {
      if (active === world) readyPoint = null;
      active.userData.suspend?.();
      active = next;
    }
  }
  function prepare() {
    const initial = { ...lastPoint };
    preparing = (async () => {
      if (!world) {
        const loaded = await loadWorld(initial);
        if (closed) { loaded.userData.close?.(); return; }
        world = loaded;
      }
      while (wanted && !closed) {
        const target = { ...lastPoint };
        const ready = await world.userData.readyAt?.(target,lastStation);
        if (!wanted || closed) break;
        if (ready === false) {
          retryAt = performance.now() + 400;
          return;
        }
        if (Math.hypot(lastPoint.x-target.x,lastPoint.z-target.z) > 140) continue;
        readyPoint = target;
        if (outside) change(world);
        return;
      }
      if (!closed) world.userData.suspend?.();
    })().catch(error => {
      if (!closed) {
        console.warn('上海街区载入失败，将在行驶中重试',error);
        retryAt = performance.now() + 2500;
      }
    }).finally(() => { preparing = null; });
  }
  function returnHome() {
    if (active === home || returning) return;
    if (!home.userData.readyAt) { change(home); return; }
    // Keep the live city frame until the suspended race has restored the same
    // waterfront. Recheck position and direction if the driver turns around.
    returning = (async () => {
      while (!outside && !closed) {
        const target = { ...lastPoint };
        const ready = await home.userData.readyAt(target, lastStation);
        if (outside || closed || ready === false) break;
        if (Math.hypot(target.x-lastPoint.x,target.z-lastPoint.z) > 85) continue;
        change(home);
        break;
      }
    })().catch(error => {
      if (!closed) console.warn('比赛街景载入失败',error);
    }).finally(() => {
      returning = null;
      if (!closed && active !== home) home.userData.suspend?.();
    });
  }
  return {
    update(point, station, leftCourse, approachingExit = false) {
      lastPoint = point;
      lastStation = station;
      outside = leftCourse;
      if (wanted && !outside && !approachingExit) {
        idleSince = performance.now();
        readyPoint = null;
        if (active === home && !preparing) world?.userData.suspend?.();
      }
      wanted = outside || approachingExit;
      if (!outside) returnHome();
      if (!wanted) {
        if (world && active !== world && !preparing && performance.now() - idleSince > 12000) {
          world.userData.close?.();
          world = null;
        }
      } else if (active === home && !preparing && performance.now() >= retryAt) {
        if (readyPoint && Math.hypot(point.x-readyPoint.x,point.z-readyPoint.z) < 85) {
          if (outside) change(world);
        } else prepare();
      }
      return active;
    },
    async prepareDeparture(point, station) {
      this.update(point, station, false, true);
      await preparing;
      return !closed && readyPoint ? world : null;
    },
    async readyAt(point, station, leftCourse) {
      retryAt = 0;
      this.update(point, station, leftCourse);
      if (leftCourse && active === home) {
        await preparing;
        return !closed && active !== home;
      }
      if (!leftCourse && returning) {
        await returning;
        return !closed && active === home;
      }
      if (active.userData.readyAt)
        return (await active.userData.readyAt(point, station)) !== false && !closed;
      active.userData.stream?.(station, point);
      return !closed;
    },
    close() {
      closed = true;
      wanted = false;
      world?.userData.close?.();
      home.userData.close?.();
    },
  };
}
