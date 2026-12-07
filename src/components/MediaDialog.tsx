import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { asset } from '@/data/portfolio';

export type Media = { url: string; title: string; kind: 'pdf' | 'image' };

type Props = {
  media: Media | null;
  onClose: () => void;
  // Série d'images parcourable avec les flèches (boutons ou clavier) sans refermer la visionneuse.
  gallery?: Media[];
  onNavigate?: (media: Media) => void;
};

const navButton =
  'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-background/70 text-foreground backdrop-blur transition hover:border-primary/60 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

// Visionneuse partagée pour les certificats, présentations et captures.
export default function MediaDialog({ media, onClose, gallery, onNavigate }: Props) {
  const index = media && gallery ? gallery.findIndex((m) => m.url === media.url) : -1;
  const canNavigate = media?.kind === 'image' && !!onNavigate && !!gallery && gallery.length > 1 && index >= 0;

  const go = (step: number) => {
    if (!canNavigate) return;
    onNavigate!(gallery![(index + step + gallery!.length) % gallery!.length]);
  };

  return (
    <Dialog open={!!media} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex h-[92svh] w-[94vw] max-w-[94vw] flex-col gap-3 border-white/10 bg-card/95 p-4 md:p-6"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') go(-1);
          if (e.key === 'ArrowRight') go(1);
        }}
      >
        <DialogTitle className="pr-8 font-mono text-sm font-normal tracking-normal text-muted-foreground">
          {media?.title}
          {canNavigate && <span className="ml-3 text-primary">{index + 1} / {gallery!.length}</span>}
        </DialogTitle>
        {media?.kind === 'pdf' && (
          <iframe
            src={`${encodeURI(asset(media.url))}#toolbar=0&navpanes=0&scrollbar=1`}
            className="h-full w-full rounded-lg border border-white/10 bg-white"
            title={media.title}
          />
        )}
        {media?.kind === 'image' && (
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            <img key={media.url} src={asset(media.url)} alt={media.title} className="max-h-full max-w-full rounded-lg object-contain" />
            {canNavigate && (
              <>
                <button type="button" aria-label="Image précédente" onClick={() => go(-1)} className={`${navButton} left-0 md:left-2`}>
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" aria-label="Image suivante" onClick={() => go(1)} className={`${navButton} right-0 md:right-2`}>
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
