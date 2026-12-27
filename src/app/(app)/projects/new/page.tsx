import { createProjectAction } from "@/app/actions/projects";
import { requireEditor } from "@/lib/access";

export default async function NewProjectPage() {
  await requireEditor();
  return (
    <form action={createProjectAction} className="panel stack" style={{ maxWidth: 640 }}>
      <h1 className="page-title">New project</h1>
      <label>
        Project name
        <input name="name" required placeholder="Cell 12 — Pick from Infeed, Place to Rack" />
      </label>
      <label>
        Customer
        <input name="customer" />
      </label>
      <label>
        Site
        <input name="site" />
      </label>
      <label>
        Description
        <textarea name="description" rows={3} />
      </label>
      <label>
        Revision label
        <input name="revisionLabel" placeholder="A" />
      </label>
      <label>
        Tags
        <input name="tags" placeholder="robot-cell, pick-place" />
      </label>
      <button type="submit">Create project</button>
    </form>
  );
}
