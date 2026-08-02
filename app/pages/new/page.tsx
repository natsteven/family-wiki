import { PageForm } from "../page-form";

export default function NewPagePage() {
  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <h1>New page</h1>
      <PageForm mode="create" />
    </main>
  );
}
