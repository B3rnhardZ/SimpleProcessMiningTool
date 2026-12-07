import { AppHeader } from "./components/AppHeader";
import { ServerStatus } from "./components/ServerStatus";
import { texts } from "./texts/de";
import "./App.css";

export function App() {
  return (
    <div className="app">
      <AppHeader />
      <main className="app__main">
        <section className="start-card">
          <h1>{texts.start.heading}</h1>
          <p>{texts.start.intro}</p>
          <p className="start-card__hint">{texts.start.comingSoon}</p>
          <ServerStatus />
        </section>
      </main>
    </div>
  );
}
