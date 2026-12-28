import Image from "next/image";
import { isRemoteLibraryImage, libraryImageSrc } from "@/lib/library-image";

type LibraryCardComponent = {
  manufacturer: string;
  mpn: string;
  description: string;
  approvalStatus: string;
  listPrice: number | null;
  leadTimeDays: number | null;
  imageUrl: string | null;
  datasheetUrl: string | null;
};

export function LibraryCard({ component }: { component: LibraryCardComponent }) {
  const src = libraryImageSrc(component.imageUrl);
  const alt = `${component.manufacturer} ${component.mpn}`;

  return (
    <article className="library-card">
      <div className="library-card-image">
        {src ? (
          isRemoteLibraryImage(src) ? (
            // Admin-entered remote URLs are shown as-is so the optimizer is not opened to arbitrary hosts.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={alt} />
          ) : (
            <Image src={src} alt={alt} fill sizes="(max-width: 900px) 100vw, 240px" />
          )
        ) : (
          <div className="library-card-placeholder" aria-hidden="true">
            {component.manufacturer.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
      <div className="library-card-body">
        <div className="muted">{component.manufacturer}</div>
        <h3>{component.mpn}</h3>
        <p>{component.description}</p>
        <div className="library-card-meta">
          <span>{component.listPrice != null ? `$${component.listPrice.toFixed(2)}` : "Price on request"}</span>
          <span>{component.leadTimeDays != null ? `${component.leadTimeDays} d` : "Lead time —"}</span>
        </div>
        <div className="row">
          <span className={`badge ${component.approvalStatus === "DEPRECATED" ? "warn" : ""}`}>
            {component.approvalStatus}
          </span>
          {component.datasheetUrl ? (
            <a href={component.datasheetUrl} target="_blank" rel="noreferrer">
              Datasheet
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
