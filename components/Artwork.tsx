export function Abacus() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="orb-lines" />
      <div className="abacus">
        <div className="rail left" />
        <div className="rail right" />
        {[
          [0, 1, 2, 6, 7],
          [0, 1, 5, 6, 7],
          [0, 4, 5, 6, 7],
          [0, 1, 2, 3, 7],
        ].map((positions, row) => (
          <div
            className={"rod row" + row}
            key={row}
            style={{ top: 12 + row * 23 + "%" }}
          >
            {positions.map((p, i) => (
              <i
                key={i}
                className="bead"
                style={{ left: p * 11.65 + 2.5 + "%" }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
export function TileArt({ type }: { type: "custom" | "sprint" | "review" }) {
  return (
    <div aria-hidden="true" className={"tile-art " + type}>
      {type === "custom" ? (
        <div className="tile-stack">
          <i>÷</i>
          <i>×</i>
          <i>+</i>
        </div>
      ) : type === "sprint" ? (
        <div className="stopwatch">
          <b />
          <i />
          <em />
        </div>
      ) : (
        <div className="review-cards">
          <i />
          <i />
          <i>↻</i>
        </div>
      )}
    </div>
  );
}
