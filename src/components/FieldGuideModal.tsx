import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  SPRITE_BAT_A,
  SPRITE_COFFEE_ROLL,
  SPRITE_FALL_SHIELD,
  SPRITE_FLAMETHROWER,
  SPRITE_FRENCH_CRULLER,
  SPRITE_GOLD_DONUT,
  SPRITE_GOLD_HELICOPTER,
  SPRITE_HORNS,
  SPRITE_MAGNET,
  SPRITE_METEOR,
  SPRITE_MINE,
  SPRITE_MOON_BOOTS,
  SPRITE_MR_FUZZ_ICON,
  SPRITE_POGO_STICK,
  SPRITE_PROPELLER,
  SPRITE_ROCKET,
  SPRITE_SHIELD,
  SPRITE_SLOWMO,
  SPRITE_SPRING_COILED,
  SPRITE_STORM_CLOUD_CHARGED,
  SPRITE_TRAMPOLINE,
  SPRITE_UFO,
  SPRITE_VORTEX,
  SpriteMatrix,
} from '../game/sprites';
import { PixelSpriteIcon } from './PixelSpriteIcon';

type GuideTab = 'powerups' | 'obstacles' | 'platforms';

interface GuideItem {
  name: string;
  subtitle: string;
  description: string;
  sprite?: SpriteMatrix;
  swatch?: 'static' | 'moving' | 'fragile' | 'phase' | 'ice' | 'conveyor';
}

const POWERUPS: GuideItem[] = [
  {
    name: 'Enemy Shield',
    subtitle: 'Auto at 750m (15s recharge) · Stack up to 3 total',
    description:
      'Cyan lunar bubble that shatters an enemy or hazard on contact. After 3 seconds the close-up bubble tucks cleanly into small shield icons in the corner HUD. Reaching 750m unlocks an automatic Enemy Shield that recharges every 15 seconds.',
    sprite: SPRITE_SHIELD,
  },
  {
    name: 'Fall Shield',
    subtitle: 'Max 1 held · Rescues bottom fall',
    description:
      'Gold rescue bubble that catches Lambo with a mega-bounce if you slip off the bottom of the screen. Strictly saves from falls, tucks into the corner shield icons after 3 seconds, and only one can be held at once.',
    sprite: SPRITE_FALL_SHIELD,
  },
  {
    name: 'Lambo Horns',
    subtitle: 'Separate slot · Headbutt 1 enemy from below',
    description:
      'Secondary shield-type power-up kept in its own slot apart from your 3 shields. Stays equipped on Lambo until you headbutt an enemy or hazard from below — shattering even unstompable threats like Mines and Meteors without spending your shields!',
    sprite: SPRITE_HORNS,
  },
  {
    name: 'Rocket Jetpack',
    subtitle: '2.2s boost · Invulnerable',
    description:
      'Blasts straight upward through hazards and spawns a trail of donuts ahead of your flight path.',
    sprite: SPRITE_ROCKET,
  },
  {
    name: 'Propeller Beanie',
    subtitle: '3.3s flight · Full steering',
    description:
      'Straps a spinning propeller onto Lambo for smooth, steerable climb speed while knocking away obstacles.',
    sprite: SPRITE_PROPELLER,
  },
  {
    name: 'Golden Helicopter',
    subtitle: '750m+ · 2x rarer · 1.5x flight · Shatters ledges',
    description:
      'Ultra-rare gold chopper that lasts 1.5x longer than the Propeller, smashing straight through platforms on the way up to drop bonus donuts — then detaches early before peak so your upper landing ledges stay intact!',
    sprite: SPRITE_GOLD_HELICOPTER,
  },
  {
    name: 'Moon Boots',
    subtitle: '12s · +25% jump · +57% slam · Max Spring Slam',
    description:
      'Attaches bouncy coiled springs to the ends of Lambo’s hooves for 12 seconds — launching 25% higher on regular jumps, 57% higher on a Boost Slam, and unlocking the +51% Maximum Boost Slam when slamming onto a regular spring!',
    sprite: SPRITE_MOON_BOOTS,
  },
  {
    name: 'Blue Pogo Stick',
    subtitle: 'Rare (3x) · 350m · +15% over Boots · 2x Bop & Donut Score',
    description:
      'Cute rare blue pogo stick available from 0m that lasts for 350m of climb, bouncing 15% higher than Moon Boots with Boost Slam support (no 2nd-slam chain) and doubling score points from enemy bops and donuts without doubling Donut Leaderboard counts.',
    sprite: SPRITE_POGO_STICK,
  },
  {
    name: 'Donut Magnet',
    subtitle: '8.5s aura · Bonus value',
    description:
      'Pulls every nearby donut directly into Lambo and boosts each regular donut from 50 to 65 base points.',
    sprite: SPRITE_MAGNET,
  },
  {
    name: 'Lunar Hourglass',
    subtitle: '6.5s slow-mo · 2x score',
    description:
      'Slows all hazards, meteors, and moving platforms while keeping Lambo agile and doubling donut and stomp points.',
    sprite: SPRITE_SLOWMO,
  },
  {
    name: 'Lunar Trampoline & Springs',
    subtitle: 'High launch · +27% slam · +51% Max Slam w/ Boots',
    description:
      'Springs launch you skyward — holding SLAM onto a regular spring boosts it 27% higher, and combining Moon Boots + Spring + Boost Slam triggers the +51% Maximum Boost Slam! Wide gold trampolines give a +75 flip bonus.',
    sprite: SPRITE_TRAMPOLINE,
  },
  {
    name: 'Flamethrower Pack',
    subtitle: 'Rare · 7.5s immunity · Always firing',
    description:
      'Equips Lambo with goggles, a fuel tank, and hose. Grants full obstacle immunity and continuously shoots flame whichever way he faces to roast Mr. Fuzz and hazards.',
    sprite: SPRITE_FLAMETHROWER,
  },
  {
    name: 'Golden Star Donut',
    subtitle: '+2 donuts · +120 base pts',
    description:
      'Rare gold donuts count double toward your tally and multiply with your active combo streak up to 5x.',
    sprite: SPRITE_GOLD_DONUT,
  },
  {
    name: 'Cinnamon Coffee Roll',
    subtitle: '280m+ · Single spawn · +3 donuts · +180 base pts',
    description:
      'Larger warm-glazed bakery swirl that appears strictly one at a time, outscoring Golden Donuts and adding 3 donuts to your Donut Leaderboard tally.',
    sprite: SPRITE_COFFEE_ROLL,
  },
  {
    name: 'French Cruller',
    subtitle: '1,500m+ · Rare bakery · +5 donuts · +260 base pts',
    description:
      'Deluxe twisted pastry matching the Coffee Roll’s larger size. Unlocks above 1,500m for the highest pastry score and +5 donuts per grab.',
    sprite: SPRITE_FRENCH_CRULLER,
  },
];

const OBSTACLES: GuideItem[] = [
  {
    name: 'Night Bat',
    subtitle: '180m+ · Stompable (+100)',
    description:
      'Flaps horizontally in a wave. Land on its back from above to crush it for a high bounce and combo points.',
    sprite: SPRITE_BAT_A,
  },
  {
    name: 'Mr. Fuzz',
    subtitle: '240m+ · Swaying tendrils · Stompable (+125)',
    description:
      'Potted leafy chomper with two horizontal swaying vine tendrils that hurt on contact. He only bites when you drift close — dodge his tendrils, jump right on his head to knock him out, or roast him with the Flamethrower.',
    sprite: SPRITE_MR_FUZZ_ICON,
  },
  {
    name: 'Storm Cloud',
    subtitle: '320m+ · Lightning telegraph',
    description:
      'Charges with yellow sparks before firing a bolt straight down. Safe to bounce on top while uncharged.',
    sprite: SPRITE_STORM_CLOUD_CHARGED,
  },
  {
    name: 'Lunar UFO',
    subtitle: '550m+ · Tractor beam · Stompable (+150)',
    description:
      'Sweeps the sky with a glowing pull beam beneath it. Steer away from the beam or stomp its dome from above.',
    sprite: SPRITE_UFO,
  },
  {
    name: 'Falling Meteor',
    subtitle: '700m+ · Top-edge warning',
    description:
      'Flashes a red warning marker at the top edge for nearly a second before streaking down. Graze past for a +35 Close bonus.',
    sprite: SPRITE_METEOR,
  },
  {
    name: 'Spiked Lunar Mine',
    subtitle: '950m+ · Orbiting · Unstompable',
    description:
      'Orbits in small ellipses with red-tipped spikes on every side. Steer around it or smash it with a shield or boost.',
    sprite: SPRITE_MINE,
  },
  {
    name: 'Void Vortex',
    subtitle: '1,100m+ · Gravity well',
    description:
      'Swirling mini black hole with a dotted gravity ring that bends your arc inward. Avoid the dark center core.',
    sprite: SPRITE_VORTEX,
  },
];

const PLATFORMS: GuideItem[] = [
  {
    name: 'Cloud & Drifting Ledges',
    subtitle: '0m+ · Solid footing',
    description:
      'Standard white clouds stay still; dashed-core clouds drift side to side across the shaft.',
    swatch: 'moving',
  },
  {
    name: 'Cracked Cloud',
    subtitle: '210m+ · Single bounce',
    description:
      'Shatters into pixel dust the moment you bounce off it. Always plan your next landing.',
    swatch: 'fragile',
  },
  {
    name: 'Phase Cloud',
    subtitle: '380m+ · Blinking',
    description:
      'Flickers as a warning before turning into an intangible dotted outline, then phases back in.',
    swatch: 'phase',
  },
  {
    name: 'Ice Ledge',
    subtitle: '480m+ · Higher jump + slide',
    description:
      'Crystalline blue ledge with icicles underneath. Gives extra jump height and slippery horizontal glide.',
    swatch: 'ice',
  },
  {
    name: 'Wind Conveyor',
    subtitle: '820m+ · Directional push',
    description:
      'Gold chevrons show the push direction. Bouncing on it boosts your sideways velocity across the lane.',
    swatch: 'conveyor',
  },
];

const PlatformPreview: React.FC<{ kind: NonNullable<GuideItem['swatch']> }> = ({ kind }) => {
  if (kind === 'fragile') {
    return (
      <div className="flex w-12 items-center justify-between gap-1">
        <span className="h-2 w-3 bg-white" />
        <span className="h-2 w-3 translate-y-1 bg-white" />
        <span className="h-2 w-3 bg-white" />
      </div>
    );
  }
  if (kind === 'phase') {
    return <div className="h-3 w-12 border border-dashed border-white/70 bg-white/15" />;
  }
  if (kind === 'ice') {
    return (
      <div className="flex flex-col items-center">
        <div className="h-2.5 w-12 bg-[#8CE8FF]" />
        <div className="flex w-10 justify-between">
          <span className="h-2 w-1 bg-[#8CE8FF]" />
          <span className="h-2.5 w-1 bg-[#8CE8FF]" />
          <span className="h-1.5 w-1 bg-[#8CE8FF]" />
        </div>
      </div>
    );
  }
  if (kind === 'conveyor') {
    return (
      <div className="flex h-3 w-12 items-center justify-center gap-1 border border-white bg-black font-mono text-[9px] font-bold text-[#F5D061]">
        &gt;&gt;&gt;
      </div>
    );
  }
  return (
    <div className="flex h-3 w-12 items-center justify-center gap-1 bg-white px-1">
      <span className="h-1 w-1.5 bg-black" />
      <span className="h-1 w-1.5 bg-black" />
      <span className="h-1 w-1.5 bg-black" />
    </div>
  );
};

interface FieldGuideModalProps {
  onClose: () => void;
}

export const FieldGuideModal: React.FC<FieldGuideModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<GuideTab>('powerups');
  const items = tab === 'powerups' ? POWERUPS : tab === 'obstacles' ? OBSTACLES : PLATFORMS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050608]/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Lunar Field Guide"
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col border-2 border-white bg-[#080A0F] text-white">
        <div className="flex items-center justify-between border-b border-white/20 px-5 py-4">
          <div className="flex items-center gap-3">
            <PixelSpriteIcon matrix={SPRITE_SPRING_COILED} size={22} />
            <h2 className="font-display text-lg tracking-wide">Field Guide</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-white/30 text-white/80 transition-colors hover:border-white hover:bg-white hover:text-black"
            aria-label="Close field guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1 border-b border-white/15 px-5 py-3">
          {(
            [
              ['powerups', 'Power-Ups (15)'],
              ['obstacles', 'Obstacles (7)'],
              ['platforms', 'Platforms (5)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 font-mono text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-white text-black'
                  : 'border border-white/20 text-white/70 hover:border-white/60 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Items List */}
        <div className="arcade-scroll flex-1 divide-y divide-white/10 overflow-y-auto px-5 py-2">
          {items.map((item) => (
            <div key={item.name} className="flex items-start gap-4 py-3.5">
              <div className="flex h-12 w-14 shrink-0 items-center justify-center border border-white/20 bg-black">
                {item.sprite ? (
                  <PixelSpriteIcon matrix={item.sprite} size={32} />
                ) : item.swatch ? (
                  <PlatformPreview kind={item.swatch} />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="font-mono text-sm font-bold text-white">{item.name}</h3>
                  <span className="font-mono text-[11px] text-white/55">{item.subtitle}</span>
                </div>
                <p className="mt-1 font-sans text-xs leading-relaxed text-white/75">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-white/20 px-5 py-3.5">
          <span className="font-mono text-[11px] text-white/55">
            Tip: Hold left/right to steer — hold the bottom SLAM button (or ↓ / S) to dive, chain 2 slams for higher lift, or Boost Slam enemies!
          </span>
          <button
            type="button"
            onClick={onClose}
            className="border-2 border-white bg-white px-5 py-2 font-mono text-xs font-bold text-black transition-colors hover:bg-black hover:text-white whitespace-nowrap"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
