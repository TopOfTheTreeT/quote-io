import {
  deleteCategoryAction,
  deleteComponentAction,
  deleteVendorAction,
  saveCategoryAction,
  saveComponentAction,
  saveVendorAction,
  importCatalogCsvAction,
} from "@/app/actions/library";
import { DeleteButton } from "@/components/DeleteButton";
import { FormModal } from "@/components/FormModal";
import { requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/db";
import { APPROVAL_STATUSES } from "@/lib/constants";
import Link from "next/link";

function VendorFields({
  vendor,
}: {
  vendor?: {
    id: string;
    name: string;
    contact: string | null;
    email: string | null;
    phone: string | null;
    notes: string | null;
  };
}) {
  return (
    <>
      {vendor ? <input type="hidden" name="id" value={vendor.id} /> : null}
      <label>
        Name
        <input name="name" defaultValue={vendor?.name ?? ""} required />
      </label>
      <label>
        Contact
        <input name="contact" defaultValue={vendor?.contact ?? ""} />
      </label>
      <label>
        Email
        <input name="email" type="email" defaultValue={vendor?.email ?? ""} />
      </label>
      <label>
        Phone
        <input name="phone" defaultValue={vendor?.phone ?? ""} />
      </label>
      <label>
        Notes
        <textarea name="notes" rows={3} defaultValue={vendor?.notes ?? ""} />
      </label>
    </>
  );
}

function CategoryFields({
  category,
  categories,
}: {
  category?: { id: string; name: string; parentId: string | null };
  categories: Array<{ id: string; name: string }>;
}) {
  return (
    <>
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <label>
        Name
        <input name="name" defaultValue={category?.name ?? ""} required />
      </label>
      <label>
        Parent
        <select name="parentId" defaultValue={category?.parentId ?? ""}>
          <option value="">Top level</option>
          {categories
            .filter((option) => option.id !== category?.id)
            .map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}

function ComponentFields({
  component,
  categories,
}: {
  component?: {
    id: string;
    manufacturer: string;
    mpn: string;
    description: string;
    categoryId: string;
    uom: string;
    listPrice: number | null;
    leadTimeDays: number | null;
    internalPartNumber: string | null;
    datasheetUrl: string | null;
    imageUrl: string | null;
    approvalStatus: string;
    notes: string | null;
  };
  categories: Array<{ id: string; name: string }>;
}) {
  return (
    <>
      {component ? <input type="hidden" name="id" value={component.id} /> : null}
      <label>
        Manufacturer
        <input name="manufacturer" defaultValue={component?.manufacturer ?? ""} required />
      </label>
      <label>
        MPN
        <input name="mpn" defaultValue={component?.mpn ?? ""} required />
      </label>
      <label>
        Description
        <input name="description" defaultValue={component?.description ?? ""} required />
      </label>
      <label>
        Category
        <select name="categoryId" defaultValue={component?.categoryId ?? categories[0]?.id} required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <label>
          UOM
          <input name="uom" defaultValue={component?.uom ?? "ea"} />
        </label>
        <label>
          List price USD
          <input name="listPrice" defaultValue={component?.listPrice ?? ""} />
        </label>
        <label>
          Lead time days
          <input name="leadTimeDays" defaultValue={component?.leadTimeDays ?? ""} />
        </label>
      </div>
      <label>
        Internal PN
        <input name="internalPartNumber" defaultValue={component?.internalPartNumber ?? ""} />
      </label>
      <label>
        Datasheet URL
        <input name="datasheetUrl" defaultValue={component?.datasheetUrl ?? ""} />
      </label>
      <label>
        Image URL
        <input name="imageUrl" defaultValue={component?.imageUrl ?? ""} />
      </label>
      <label>
        Approval status
        <select name="approvalStatus" defaultValue={component?.approvalStatus ?? "APPROVED"}>
          {APPROVAL_STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </label>
      <label>
        Notes
        <textarea name="notes" rows={3} defaultValue={component?.notes ?? ""} />
      </label>
    </>
  );
}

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
        <div className="row">
          <Link href="/admin/audit">Audit log</Link>
          <Link href="/admin/users">Users and roles</Link>
        </div>
      </div>

      <section className="panel stack">
        <div className="panel-head">
          <h2>Vendors</h2>
          <FormModal title="Add vendor" action={saveVendorAction} submitLabel="Add vendor" triggerLabel="Add vendor">
            <VendorFields />
          </FormModal>
        </div>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Email</th>
              <th>Phone</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {vendors.map((vendor) => (
              <tr key={vendor.id}>
                <td>{vendor.name}</td>
                <td>{vendor.contact ?? "—"}</td>
                <td>{vendor.email ?? "—"}</td>
                <td>{vendor.phone ?? "—"}</td>
                <td>
                  <div className="row-actions">
                    <FormModal
                      title={`Edit ${vendor.name}`}
                      action={saveVendorAction}
                      submitLabel="Save vendor"
                      triggerIcon="edit"
                      triggerAriaLabel={`Edit ${vendor.name}`}
                    >
                      <VendorFields vendor={vendor} />
                    </FormModal>
                    <DeleteButton
                      action={deleteVendorAction}
                      title={`Delete ${vendor.name}`}
                      message={`Delete vendor ${vendor.name}? This cannot be undone.`}
                      ariaLabel={`Delete ${vendor.name}`}
                    >
                      <input type="hidden" name="id" value={vendor.id} />
                    </DeleteButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel stack">
        <div className="panel-head">
          <h2>Categories</h2>
          <FormModal
            title="Add category"
            action={saveCategoryAction}
            submitLabel="Add category"
            triggerLabel="Add category"
          >
            <CategoryFields categories={categories} />
          </FormModal>
        </div>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Parent</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => (
              <tr key={category.id}>
                <td>{category.name}</td>
                <td>{categories.find((item) => item.id === category.parentId)?.name ?? "Top level"}</td>
                <td>
                  <div className="row-actions">
                    <FormModal
                      title={`Edit ${category.name}`}
                      action={saveCategoryAction}
                      submitLabel="Save category"
                      triggerIcon="edit"
                      triggerAriaLabel={`Edit ${category.name}`}
                    >
                      <CategoryFields category={category} categories={categories} />
                    </FormModal>
                    <DeleteButton
                      action={deleteCategoryAction}
                      title={`Delete ${category.name}`}
                      message={`Delete category ${category.name}? Child categories and components must be moved first.`}
                      ariaLabel={`Delete ${category.name}`}
                    >
                      <input type="hidden" name="id" value={category.id} />
                    </DeleteButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel stack">
        <div className="panel-head">
          <h2>Components</h2>
          <div className="row">
            <FormModal
              title="Import catalog CSV"
              action={importCatalogCsvAction}
              submitLabel="Import CSV"
              triggerLabel="Import CSV"
            >
              <p className="muted">
                Columns: manufacturer, mpn, description, category, uom, listPrice, leadTimeDays, datasheetUrl, imageUrl,
                internalPartNumber, approvalStatus, notes. Category must match an existing category name.
              </p>
              <label>
                CSV file
                <input name="file" type="file" accept=".csv,text/csv" required />
              </label>
            </FormModal>
            <FormModal
              title="Add component"
              action={saveComponentAction}
              submitLabel="Add component"
              triggerLabel="Add component"
              wide
            >
              <ComponentFields categories={categories} />
            </FormModal>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Manufacturer</th>
              <th>MPN</th>
              <th>Description</th>
              <th>Category</th>
              <th>Status</th>
              <th>Price</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {components.map((component) => (
              <tr key={component.id}>
                <td>{component.manufacturer}</td>
                <td>{component.mpn}</td>
                <td>{component.description}</td>
                <td>{component.category.name}</td>
                <td>{component.approvalStatus}</td>
                <td>{component.listPrice != null ? `$${component.listPrice.toFixed(2)}` : "—"}</td>
                <td>
                  <div className="row-actions">
                    <FormModal
                      title={`Edit ${component.mpn}`}
                      action={saveComponentAction}
                      submitLabel="Save component"
                      triggerIcon="edit"
                      triggerAriaLabel={`Edit ${component.manufacturer} ${component.mpn}`}
                      wide
                    >
                      <ComponentFields component={component} categories={categories} />
                    </FormModal>
                    <DeleteButton
                      action={deleteComponentAction}
                      title={`Delete ${component.mpn}`}
                      message={`Delete ${component.manufacturer} ${component.mpn}? Components used on a BOM cannot be deleted.`}
                      ariaLabel={`Delete ${component.manufacturer} ${component.mpn}`}
                    >
                      <input type="hidden" name="id" value={component.id} />
                    </DeleteButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
