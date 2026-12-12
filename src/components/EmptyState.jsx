import { PackageOpen } from 'lucide-react'

export default function EmptyState({ title, description }) {
  return (
    <div className="empty">
      <span className="empty-icon"><PackageOpen size={22} /></span>
      <strong>{title}</strong>
      {description && <span>{description}</span>}
    </div>
  )
}
