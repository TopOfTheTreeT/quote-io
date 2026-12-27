import Link from "next/link";
import { ProjectTabs } from "@/components/ProjectTabs";
import { FormModal } from "@/components/FormModal";
import { DeleteButton } from "@/components/DeleteButton";
import {
  createConfigurationAction,
  deleteConfigurationAction,
  duplicateConfigurationAction,
  renameConfigurationAction,
  setBaselineConfigurationAction,
} from "@/app/actions/projects";
import { loadProject, requirePageUser } from "@/lib/access";
import { canEditProjects } from "@/lib/rbac";
import { prisma } from "@/lib/db";

export default async function ConfigurationsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const project = await loadProject(id);
  const editable = canEditProjects(user.role);
  const stats = await Promise.all(
    project.configurations.map(async (configuration) => ({
      id: configuration.id,
      bom: await prisma.bomLine.count({ where: { configurationId: configuration.id } }),
      io: await prisma.ioPoint.count({ where: { configurationId: configuration.id } }),
    })),
  );
  const byId = Object.fromEntries(stats.map((row) => [row.id, row]));

  return (
    <div className="stack">
      <h1 className="page-title">{project.name}</h1>
      <ProjectTabs projectId={id} active="Configurations" />
      <div className="panel stack">
        <div className="panel-head">
          <h2>Configurations</h2>
          {editable ? (
            <FormModal
              title="Add configuration"
              action={createConfigurationAction}
              submitLabel="Add configuration"
              triggerLabel="Add configuration"
            >
              <input type="hidden" name="projectId" value={id} />
              <label>
                Name
                <input name="name" placeholder="Config B — Siemens" required />
              </label>
            </FormModal>
          ) : null}
        </div>
        <table>
          <thead>
            <tr>
              <th>Configuration</th>
              <th>Baseline</th>
              <th>BOM lines</th>
              <th>IO points</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {project.configurations.map((configuration) => (
              <tr key={configuration.id}>
                <td>{configuration.name}</td>
                <td>{configuration.isBaseline ? "Yes" : "No"}</td>
                <td>{byId[configuration.id]?.bom ?? 0}</td>
                <td>{byId[configuration.id]?.io ?? 0}</td>
                <td className="row">
                  <Link href={`/projects/${id}/bom?config=${configuration.id}`}>Open BOM</Link>
                  {editable && !configuration.isBaseline ? (
                    <form action={setBaselineConfigurationAction}>
                      <input type="hidden" name="projectId" value={id} />
                      <input type="hidden" name="id" value={configuration.id} />
                      <button className="secondary" type="submit">
                        Mark baseline
                      </button>
                    </form>
                  ) : null}
                  {editable ? (
                    <>
                      <FormModal
                        title={`Rename ${configuration.name}`}
                        action={renameConfigurationAction}
                        submitLabel="Save name"
                        triggerIcon="edit"
                        triggerAriaLabel={`Rename ${configuration.name}`}
                      >
                        <input type="hidden" name="projectId" value={id} />
                        <input type="hidden" name="id" value={configuration.id} />
                        <label>
                          Name
                          <input name="name" defaultValue={configuration.name} required />
                        </label>
                      </FormModal>
                      <form action={duplicateConfigurationAction}>
                        <input type="hidden" name="projectId" value={id} />
                        <input type="hidden" name="id" value={configuration.id} />
                        <button className="secondary" type="submit">
                          Duplicate
                        </button>
                      </form>
                      {project.configurations.length > 1 ? (
                        <DeleteButton
                          action={deleteConfigurationAction}
                          title={`Delete ${configuration.name}`}
                          message={`Delete ${configuration.name} and its BOM and IO? Configurations with issued RFQs cannot be deleted.`}
                          ariaLabel={`Delete ${configuration.name}`}
                        >
                          <input type="hidden" name="projectId" value={id} />
                          <input type="hidden" name="id" value={configuration.id} />
                        </DeleteButton>
                      ) : null}
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
