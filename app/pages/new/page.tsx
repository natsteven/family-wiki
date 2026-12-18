import { PageForm } from "../page-form";

export default function NewPagePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">New page</h1>
      <div className="mt-6">
        <PageForm mode="create" />
      </div>
    </main>
  );
}
