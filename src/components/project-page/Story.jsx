/** The written part: what I did, how it works, what I would change. */

const Block = ({ title, children }) => (
  <section className="story-block">
    <h3 className="story-title">{title}</h3>
    {children}
  </section>
);

const Stitched = ({ items }) => (
  <ul className="story-list">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

export const Story = ({ project: p, lang, t }) => {
  const good = p.strengths?.[lang];
  const change = p.weaknesses?.[lang];
  return (
    <div className="story">
      {p.myWork?.[lang]?.length > 0 && (
        <Block title={t.myWorkTitle}>
          {p.myWork[lang].length > 1 ? (
            <Stitched items={p.myWork[lang]} />
          ) : (
            <p>{p.myWork[lang][0]}</p>
          )}
        </Block>
      )}
      {p.howItWasMade?.[lang] && (
        <Block title={t.howTitle}>
          <p>{p.howItWasMade[lang]}</p>
        </Block>
      )}
      {p.techWins?.[lang]?.length > 0 && (
        <Block title={t.techWinsTitle}>
          <Stitched items={p.techWins[lang]} />
        </Block>
      )}
      {(good || change) && (
        <div className="story-pair">
          {good && (
            <Block title={t.strengthsTitle}>
              <p>{good}</p>
            </Block>
          )}
          {change && (
            <Block title={t.weaknessesTitle}>
              <p>{change}</p>
            </Block>
          )}
        </div>
      )}
    </div>
  );
};
