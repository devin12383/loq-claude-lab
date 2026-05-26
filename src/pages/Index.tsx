import GameCanvas from '@/components/GameCanvas';

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background gap-4 p-4">
      <h1 className="text-primary font-mono text-xl tracking-wider">⚔ THE LEGEND OF ADVENTURE ⚔</h1>
      <GameCanvas />
      <div className="font-mono text-xs text-center grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-muted-foreground">
        <p><span className="text-primary">WASD / Arrows</span> Move</p>
        <p><span className="text-primary">Space</span> Attack (Sword)</p>
        <p><span className="text-primary">B</span> Boomerang</p>
        <p><span className="text-primary">Shift</span> Shield (Hold)</p>
        <p><span className="text-primary">Enter</span> Start / Confirm</p>
        <p><span className="text-primary">N</span> New Game</p>
      </div>
    </div>
  );
};

export default Index;
