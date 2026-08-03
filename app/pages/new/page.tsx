import { PageForm } from "../page-form";

export default function NewPagePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">New page</h1>
      <div className="mt-6">
        <PageForm mode="create" />
      </div>
    </main>
  );
}
