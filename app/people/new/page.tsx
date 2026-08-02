import { PersonForm } from "../person-form";

export default function NewPersonPage() {
  return (
    <main style={{ maxWidth: 640, margin: "2rem auto" }}>
      <h1>Add person</h1>
      <PersonForm mode="create" />
    </main>
  );
}
