import { CharacterForm } from "@/components/CharacterForm";
import { ResearchForm } from "@/components/ResearchForm";

export default function CreatePage() {
  return (
    <section className="narrow">
      <h1>Create a character</h1>
      <p className="muted">Adult characters only. Age 18 or older is required.</p>
      <h2>Research a character</h2>
      <p className="muted">
        Type a name. Hearth researches them with Grok, writes the personality, creates the character,
        and generates scene images.
      </p>
      <ResearchForm />
      <h2 className="section-gap">Or write one yourself</h2>
      <CharacterForm />
    </section>
  );
}
