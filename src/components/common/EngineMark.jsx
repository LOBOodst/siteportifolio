// Engine families keep a colour code: red = Unreal / C++, green = Unity / C#,
// blue = tools and web. The mark is a stitched scrap of cloth, always next to
// the name of the engine, never alone.
export const ENGINE_FAMILIES = {
  unreal: { label: "Unreal Engine", swatch: "bg-axis-x" },
  sdl: { label: "C++ / SDL2", swatch: "bg-axis-x" },
  unity: { label: "Unity", swatch: "bg-axis-y" },
  tools: { label: "Python / Node.js", swatch: "bg-axis-z" },
};

export const getEngineFamily = (project) => {
  const tech = project.tech.join(" ");
  if (/SDL/.test(tech)) return "sdl";
  if (/Unreal|C\+\+/.test(tech)) return "unreal";
  if (/Unity|C#/.test(tech)) return "unity";
  return "tools";
};

export const EngineSwatch = ({ family, className = "" }) => (
  <span
    aria-hidden="true"
    className={`swatch ${ENGINE_FAMILIES[family].swatch} ${className}`}
  />
);

export const EngineMark = ({ project, family: familyProp, className = "" }) => {
  const family = familyProp || getEngineFamily(project);
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <EngineSwatch family={family} />
      {ENGINE_FAMILIES[family].label}
    </span>
  );
};
