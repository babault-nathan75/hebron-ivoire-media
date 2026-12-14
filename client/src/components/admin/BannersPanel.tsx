import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { bannerListSchema, MAX_HOME_BANNERS, type HomeBanner } from "@shared/homeBanners";
import { useCloudinaryUpload } from "@/lib/cloudinary";
import { trpc } from "@/lib/trpc";

type BannerDraft = HomeBanner & { id: string };

export function BannersPanel() {
  const query = trpc.site.banners.useQuery();
  if (query.isPending) return <p>Chargement des bannières…</p>;
  if (query.isError) return <p>Impossible de charger les bannières. <button type="button" onClick={() => void query.refetch()}>Réessayer</button></p>;
  return <BannerForm initialBanners={query.data} />;
}

function BannerForm({ initialBanners }: { initialBanners: HomeBanner[] }) {
  const utils = trpc.useUtils();
  const [banners, setBanners] = useState<BannerDraft[]>(() => initialBanners.map((banner) => ({ ...banner, id: crypto.randomUUID() })));
  const [uploading, setUploading] = useState(false);
  const uploadImage = useCloudinaryUpload();
  const save = trpc.site.saveBanners.useMutation({
    onSuccess: (saved) => {
      utils.site.banners.setData(undefined, saved);
      toast.success("Bannières enregistrées.");
    },
    onError: (error) => toast.error(error.message),
  });
  const busy = uploading || save.isPending;

  function update(id: string, field: keyof HomeBanner, value: string) {
    setBanners((drafts) => drafts.map((draft) => draft.id === id ? { ...draft, [field]: value } : draft));
  }

  async function upload(id: string, file: File) {
    if (!file.type.startsWith("image/")) return void toast.error("Choisissez un fichier image.");
    setUploading(true);
    try {
      const { url } = await uploadImage(file);
      update(id, "image", url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Échec du téléversement.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form className="admin-panel" onSubmit={(event) => {
      event.preventDefault();
      const result = bannerListSchema.safeParse(banners);
      if (!result.success) return void toast.error(result.error.issues[0]?.message ?? "Vérifiez les champs des bannières.");
      save.mutate(result.data);
    }}>
      <div className="admin-panel-head">
        <div>
          <h2>Bannières de la page d’accueil</h2>
          <p>Une seule image par bannière, adaptée à tous les écrans. À partir de deux bannières, elles défilent toutes les quatre minutes.</p>
        </div>
        <button className="editor-primary" type="submit" disabled={busy}><Save size={16} /> Enregistrer les bannières</button>
      </div>
      {banners.map((banner, index) => (
        <fieldset className="admin-card" key={banner.id} disabled={busy}>
          <legend>Bannière {index + 1}</legend>
          <div className="admin-grid items-start">
            <div className="grid gap-3">
              <label>
                <span>Image de la bannière</span>
                <span className="adm-banner-upload">
                  <input className="sr-only" type="file" accept="image/*" aria-label="Sélectionner l’image de votre bannière" onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void upload(banner.id, file);
                  }} />
                  Cliquez ici pour importer votre bannière
                </span>
              </label>
              {/* <label>
                <span>Ou adresse directe de l’image</span>
                <input required maxLength={2000} placeholder="https://… ou /brand/…" value={banner.image} onChange={(event) => update(banner.id, "image", event.target.value)} />
                <small>Collez ici l’adresse d’une image déjà hébergée pour l’utiliser dans la bannière.</small>
              </label> */}
            </div>
            <label>
              <span>Lien de destination (facultatif)</span>
              <input maxLength={2000} placeholder="https://…" value={banner.href} onChange={(event) => update(banner.id, "href", event.target.value)} />
              <small>Page qui s’ouvre quand un lecteur clique sur la bannière. Laissez vide pour afficher une bannière sans lien.</small>
            </label>
            <div className="admin-span">
              <button className="adm-btn adm-btn-ghost adm-banner-remove" type="button" onClick={() => {
                if (window.confirm(`Retirer la bannière ${index + 1} ? Le retrait sera appliqué à l’enregistrement.`)) {
                  setBanners((drafts) => drafts.filter((draft) => draft.id !== banner.id));
                }
              }}>
                <Trash2 size={16} /> Retirer cette bannière
              </button>
            </div>
          </div>
        </fieldset>
      ))}
      <div>
        <button className="editor-primary" type="button" disabled={busy || banners.length >= MAX_HOME_BANNERS} onClick={() => setBanners((drafts) => [...drafts, {
          id: crypto.randomUUID(),
          image: "",
          href: "",
        }])}><Plus size={16} /> Ajouter une bannière</button>
      </div>
    </form>
  );
}
