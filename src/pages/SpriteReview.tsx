import { useState, useCallback } from 'react';

interface SpriteEntry {
  name: string;
  label: string;
  src: string;
  status: 'pending' | 'approved' | 'rejected';
  category: string;
}

// All sprites have been reviewed and implemented. 
// Merchant was redesigned to be wholesome. Nothing remaining.
const INITIAL_SPRITES: SpriteEntry[] = [];

export default function SpriteReview() {
  const [sprites, setSprites] = useState<SpriteEntry[]>(INITIAL_SPRITES);

  const updateStatus = useCallback((name: string, status: 'approved' | 'rejected') => {
    setSprites(prev => prev.map(s => s.name === name ? { ...s, status } : s));
  }, []);

  const approved = sprites.filter(s => s.status === 'approved');
  const rejected = sprites.filter(s => s.status === 'rejected');
  const pending = sprites.filter(s => s.status === 'pending');
  const categories = [...new Set(sprites.map(s => s.category))];

  return (
    <div className="min-h-screen bg-background p-6">
      <h1 className="text-primary font-mono text-2xl mb-2 text-center">🎨 Sprite Review</h1>
      <p className="text-muted-foreground font-mono text-sm text-center mb-6">
        {approved.length} approved · {rejected.length} to redesign · {pending.length} pending
      </p>

      {sprites.length === 0 && (
        <div className="mt-8 text-center">
          <p className="text-foreground font-mono text-lg mb-2">
            ✅ All sprites reviewed and implemented!
          </p>
          <p className="text-muted-foreground font-mono text-sm">
            15 overworld sprites approved and integrated into the renderer.
            Merchant redesigned to be wholesome.
          </p>
          <a href="/" className="inline-block mt-4 px-6 py-2 bg-primary text-primary-foreground rounded font-mono text-sm hover:bg-primary/90 transition-colors">
            ← Back to Game
          </a>
        </div>
      )}

      {categories.map(cat => (
        <div key={cat} className="mb-8">
          <h2 className="text-foreground font-mono text-lg mb-3 text-center border-b border-border pb-1">{cat}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {sprites.filter(s => s.category === cat).map(sprite => (
              <div
                key={sprite.name}
                className={`rounded-lg border-2 p-4 flex flex-col items-center gap-3 transition-colors ${
                  sprite.status === 'approved'
                    ? 'border-green-500 bg-green-500/10'
                    : sprite.status === 'rejected'
                    ? 'border-red-500 bg-red-500/10'
                    : 'border-border bg-card'
                }`}
              >
                <div className="text-foreground font-mono text-sm font-bold">{sprite.label}</div>
                <div className="bg-muted rounded p-2" style={{ imageRendering: 'pixelated' as any }}>
                  <img
                    src={sprite.src}
                    alt={sprite.label}
                    width={128}
                    height={128}
                    style={{ imageRendering: 'pixelated' }}
                    className="block"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateStatus(sprite.name, 'approved')}
                    className={`px-4 py-2 rounded font-mono text-sm transition-colors ${
                      sprite.status === 'approved'
                        ? 'bg-green-600 text-white'
                        : 'bg-muted text-foreground hover:bg-green-600 hover:text-white'
                    }`}
                  >
                    ✅ Approve
                  </button>
                  <button
                    onClick={() => updateStatus(sprite.name, 'rejected')}
                    className={`px-4 py-2 rounded font-mono text-sm transition-colors ${
                      sprite.status === 'rejected'
                        ? 'bg-red-600 text-white'
                        : 'bg-muted text-foreground hover:bg-red-600 hover:text-white'
                    }`}
                  >
                    🔄 Redesign
                  </button>
                </div>
                {sprite.status !== 'pending' && (
                  <span className={`font-mono text-xs ${
                    sprite.status === 'approved' ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {sprite.status === 'approved' ? '✓ APPROVED' : '✗ NEEDS REDESIGN'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
