import type { AssetBox } from "../types";

type AssetListProps = {
  assets: AssetBox[];
  selectedAssetId: string | null;
  onSelectAsset: (assetId: string) => void;
  onUpdateAsset: (assetId: string, updates: Partial<AssetBox>) => void;
  onDeleteAsset: (assetId: string) => void;
};

export function AssetList({ assets, selectedAssetId, onSelectAsset, onUpdateAsset, onDeleteAsset }: AssetListProps) {
  if (assets.length === 0) {
    return <p className="empty-state">Draw a rectangle over the image to create an asset box.</p>;
  }

  return (
    <div className="asset-list">
      {assets.map((asset) => (
        <button
          className="asset-row"
          data-selected={asset.id === selectedAssetId}
          key={asset.id}
          type="button"
          onClick={() => onSelectAsset(asset.id)}
        >
          <input
            aria-label="Asset name"
            value={asset.name}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onUpdateAsset(asset.id, { name: event.target.value })}
          />
          <span>
            {asset.width} x {asset.height}
          </span>
          <label className="asset-background" onClick={(event) => event.stopPropagation()}>
            Background
            <select
              value={asset.background_mode}
              onChange={(event) => onUpdateAsset(asset.id, { background_mode: event.target.value })}
            >
              <option value="none">Keep</option>
              <option value="rembg">Remove background</option>
            </select>
          </label>
          <button
            aria-label={`Delete ${asset.name}`}
            className="asset-delete"
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDeleteAsset(asset.id);
            }}
          >
            Delete
          </button>
        </button>
      ))}
    </div>
  );
}
