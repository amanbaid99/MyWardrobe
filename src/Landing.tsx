import { Garment } from "./Garment";
import { Icon } from "./Icon";
import { demoWardrobe } from "./domain";
import { tint } from "./ui";

const showcase = [7, 3, 6, 10, 14].map((i) => demoWardrobe[i]);

export function Landing({
  ready,
  onSignIn,
  onSample,
}: {
  ready: boolean;
  onSignIn: () => void;
  onSample: () => void;
}) {
  return (
    <div className="landing">
      <header className="landing-bar">
        <span className="brand">Wardrobe</span>
        <button className="ghost" onClick={onSignIn} disabled={!ready}>
          Sign in
        </button>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <p className="kicker">Your closet, without the clutter</p>
          <h1>Outfit ideas from clothes you already own.</h1>
          <p className="lead">
            Snap a key piece and it becomes a clean illustration with its colour, type and occasion filled in. Build
            looks, save the good ones, and keep notes on every perfume.
          </p>
          <div className="hero-actions">
            <button className="primary large" disabled={!ready} onClick={onSignIn}>
              Open my wardrobe <Icon name="arrow" />
            </button>
            <button className="secondary large" onClick={onSample}>
              Explore a sample wardrobe
            </button>
          </div>
          <p className="muted small">Sign in with the email you use for your tracker account.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          {showcase.map((item, n) => (
            <div key={item.item_id} className={`hero-tile t${n}`} style={tint(item)}>
              <Garment item={item} />
            </div>
          ))}
        </div>
      </section>
      <section className="features">
        {[
          ["camera", "Snap, don't store", "AI reads the colour and type from your photo, then throws the photo away. Bad lighting never shows up in your closet."],
          ["outfits", "Build and save looks", "Mix pieces yourself or shuffle for ideas, lock what you love, and save looks for later."],
          ["perfume", "A scent journal", "Rate each perfume, note how it feels, and track which ones are clones of another scent's DNA."],
        ].map(([icon, title, body]) => (
          <article key={title} className="feature">
            <Icon name={icon} />
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
