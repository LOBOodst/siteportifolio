/*
  A small hierarchical state machine.

  States form a tree. Only leaves are ever "current", but the whole path from
  the root counts as active. Each step the path is asked, parent first, whether
  it wants to leave: a rule written once on a parent ("I heard something")
  covers all of its children, and a child only writes what is special to it.

    states = {
      calm:   { first: "patrol", next: (c) => c.heard && "alert" },
      patrol: { parent: "calm", enter, update, next },
      ...
    }

  Going to a parent enters its `first` child. States that stay on the path are
  neither left nor entered again.
*/
export const createMachine = (states, start, owner) => {
  const pathOf = (name) => {
    const path = [];
    for (let s = name; s; s = states[s].parent) path.unshift(s);
    return path;
  };
  const leafOf = (name) => {
    let s = name;
    while (states[s].first) s = states[s].first;
    return s;
  };
  // Worked out once, so changing state allocates nothing.
  const paths = {};
  for (const name of Object.keys(states)) paths[name] = pathOf(leafOf(name));

  const m = {
    path: [],
    leaf: "",
    time: 0, // seconds in the current leaf
    go(name) {
      const to = paths[name];
      const from = m.path;
      let shared = 0;
      while (
        shared < from.length &&
        shared < to.length - 1 &&
        from[shared] === to[shared]
      )
        shared += 1;
      for (let i = from.length - 1; i >= shared; i--)
        states[from[i]].exit?.(owner);
      m.path = to;
      m.leaf = to[to.length - 1];
      m.time = 0;
      for (let i = shared; i < to.length; i++) states[to[i]].enter?.(owner);
    },
    step(dt) {
      m.time += dt;
      for (const name of m.path) {
        const to = states[name].next?.(owner, m.time);
        if (to) {
          m.go(to);
          break;
        }
      }
      states[m.leaf].update?.(owner, dt, m.time);
    },
    in: (name) => m.path.includes(name),
  };
  m.go(start);
  return m;
};
