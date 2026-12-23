import { CharacterForm } from "@/components/CharacterForm";

export default function CreatePage() {
  return (
    <section className="narrow">
      <h1>Create a character</h1>
      <p className="muted">Adult characters only. Age 18 or older is required.</p>
      <CharacterForm />
    </section>
  );
}
