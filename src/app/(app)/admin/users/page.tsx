import { updateUserRoleAction } from "@/app/actions/projects";
import { requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/db";
import { USER_ROLES } from "@/lib/constants";

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await prisma.user.findMany({ orderBy: { email: "asc" } });
  return (
    <div className="stack">
      <h1 className="page-title">Users and roles</h1>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>
                  <form action={updateUserRoleAction} className="row">
                    <input type="hidden" name="id" value={user.id} />
                    <select name="role" defaultValue={user.role}>
                      {USER_ROLES.map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                    <button className="secondary" type="submit">
                      Save
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
