import { Link } from "react-router-dom";
import { IconArrowLeft } from "./icons.jsx";

export default function PageHeader({ eyebrow, title, description, actions, back, meta }) {
  return (
    <div className="border-b border-border bg-surface px-4 py-5 sm:px-6 lg:px-8">
      {back && (
        <Link to={back.to} className="back-link mb-4 inline-flex">
          <IconArrowLeft size={14} />
          {back.label}
        </Link>
      )}
      {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {description && <p className="page-sub">{description}</p>}
          {meta && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {meta}
            </div>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
