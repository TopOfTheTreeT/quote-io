import {
  deleteComponentAction,
  deleteVendorAction,
  saveCategoryAction,
  saveComponentAction,
  saveVendorAction,
} from "@/app/actions/library";
import { requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/db";
import { APPROVAL_STATUSES } from "@/lib/constants";
import Link from "next/link";

export default async function AdminPage() {
  await requireAdmin();
  const [vendors, categories, components] = await Promise.all([
    prisma.vendor.findMany({ orderBy: { name: "asc" } }),
    prisma.componentCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.component.findMany({ include: { category: true }, orderBy: [{ manufacturer: "asc" }, { mpn: "asc" }] }),
  ]);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 className="page-title">Admin library</h1>
        <Link href="/admin/users">Users and roles</Link>
      </div>

      <section className="panel stack">
        <h2>Vendors</h2>
        <form action={saveVendorAction} className="row">
          <input name="name" placeholder="Vendor name" required />
          <input name="contact" placeholder="Contact" />
          <input name="email" placeholder="Email" />
          <button type="submit">Add vendor</button>
        </form>
        <table>
          <tbody>
            {vendors.map((vendor) => (
              <tr key={vendor.id}>
                <td>{vendor.name}</td>
                <td>{vendor.email ?? "—"}</td>
                <td>
                  <form action={deleteVendorAction}>
                    <input type="hidden" name="id" value={vendor.id} />
                    <button className="danger" type="submit">
                      Delete
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel stack">
        <h2>Categories</h2>
        <form action={saveCategoryAction} className="row">
          <input name="name" placeholder="Category name" required />
          <select name="parentId" defaultValue="">
            <option value="">Top level</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <button type="submit">Add category</button>
        </form>
        <ul>
          {categories.map((category) => (
            <li key={category.id}>
              {category.name}
              {category.parentId ? " (nested)" : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel stack">
        <h2>Components</h2>
        <form action={saveComponentAction} className="stack">
          <div className="row">
            <input name="manufacturer" placeholder="Manufacturer" required />
            <input name="mpn" placeholder="MPN" required />
            <input name="description" placeholder="Description" required />
            <select name="categoryId" required>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="row">
            <input name="uom" defaultValue="ea" />
            <input name="listPrice" placeholder="List price USD" />
            <input name="leadTimeDays" placeholder="Lead time days" />
            <input name="internalPartNumber" placeholder="Internal PN" />
            <input name="datasheetUrl" placeholder="Datasheet URL" />
            <select name="approvalStatus" defaultValue="APPROVED">
              {APPROVAL_STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
            <button type="submit">Add component</button>
          </div>
        </form>
        <table>
          <thead>
            <tr>
              <th>Manufacturer</th>
              <th>MPN</th>
              <th>Category</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {components.map((component) => (
              <tr key={component.id}>
                <td>{component.manufacturer}</td>
                <td>{component.mpn}</td>
                <td>{component.category.name}</td>
                <td>
                  <form action={saveComponentAction} className="row">
                    <input type="hidden" name="id" value={component.id} />
                    <input type="hidden" name="manufacturer" value={component.manufacturer} />
                    <input type="hidden" name="mpn" value={component.mpn} />
                    <input type="hidden" name="description" value={component.description} />
                    <input type="hidden" name="categoryId" value={component.categoryId} />
                    <input type="hidden" name="uom" value={component.uom} />
                    <select name="approvalStatus" defaultValue={component.approvalStatus}>
                      {APPROVAL_STATUSES.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                    <button className="secondary" type="submit">
                      Update status
                    </button>
                  </form>
                </td>
                <td>
                  <form action={deleteComponentAction}>
                    <input type="hidden" name="id" value={component.id} />
                    <button className="danger" type="submit">
                      Delete
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
