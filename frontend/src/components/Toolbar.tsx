type ToolbarProps = {
  canDelete: boolean;
  canSave: boolean;
  isSaving: boolean;
  onDelete: () => void;
  onSave: () => void;
};

export function Toolbar({ canDelete, canSave, isSaving, onDelete, onSave }: ToolbarProps) {
  return (
    <div className="toolbar">
      <button type="button" onClick={onSave} disabled={!canSave || isSaving}>
        {isSaving ? "Saving..." : "Save Project"}
      </button>
      <button type="button" onClick={onDelete} disabled={!canDelete}>
        Delete Selected
      </button>
    </div>
  );
}
