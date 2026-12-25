"use client";

import { useState } from "react";
import {
  formatAvatarTransformStyle,
  getAvatarLayerTransform,
  getBaseCharacterImagePath,
  type AvatarLayerTransform,
} from "@/lib/gamification/constants";
import type { ShopItemModel } from "@/lib/gamification/profile-loader";
import { cn } from "@/lib/utils";
import type { AvatarBaseCharacter } from "@/types/database";

export interface AvatarEquippedItems {
  bg: ShopItemModel | null;
  mount: ShopItemModel | null;
  outfit: ShopItemModel | null;
  hat: ShopItemModel | null;
  accessory: ShopItemModel | null;
  pet: ShopItemModel | null;
}

interface AvatarStageProps {
  baseCharacter: AvatarBaseCharacter;
  equipped: AvatarEquippedItems;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function LayerImage({
  src,
  alt,
  zIndexClass,
  objectFit = "contain",
  transform,
  fallback,
}: {
  src: string;
  alt: string;
  zIndexClass: string;
  objectFit?: "contain" | "cover";
  transform?: AvatarLayerTransform;
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    if (!fallback) return null;
    return (
      <div
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center",
          zIndexClass
        )}
      >
        {fallback}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      style={
        transform
          ? { transform: formatAvatarTransformStyle(transform) }
          : undefined
      }
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full select-none transition-transform duration-200",
        objectFit === "cover" ? "object-cover" : "object-contain",
        zIndexClass
      )}
    />
  );
}

/**
 * Base character layer: tries `*_sit.png` when mounted, automatically falls back
 * to `*_stand.png` if `*_sit.png` is missing, and finally to crisp SVG fallback.
 */
function BaseCharacterLayer({
  baseCharacter,
  isMounted,
  transform,
}: {
  baseCharacter: AvatarBaseCharacter;
  isMounted: boolean;
  transform: AvatarLayerTransform;
}) {
  const [stage, setStage] = useState<"primary" | "stand_fallback" | "svg">(
    "primary"
  );

  const primarySrc = getBaseCharacterImagePath(baseCharacter, isMounted);
  const standSrc = getBaseCharacterImagePath(baseCharacter, false);

  if (stage === "svg") {
    return (
      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
        <BaseCharacterFallbackSvg
          baseCharacter={baseCharacter}
          isMounted={isMounted}
        />
      </div>
    );
  }

  const currentSrc = stage === "primary" ? primarySrc : standSrc;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={currentSrc}
      alt={
        baseCharacter === "male"
          ? "ตัวละครนักเรียนชาย"
          : "ตัวละครนักเรียนหญิง"
      }
      onError={() => {
        if (stage === "primary" && isMounted) {
          setStage("stand_fallback");
        } else {
          setStage("svg");
        }
      }}
      style={{ transform: formatAvatarTransformStyle(transform) }}
      className="pointer-events-none absolute inset-0 z-30 h-full w-full object-contain select-none transition-transform duration-200"
    />
  );
}

function BgFallbackSvg({ code }: { code?: string }) {
  if (code === "bg_chalkboard") {
    return (
      <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="320" fill="#1E3A2F" />
        <rect x="10" y="10" width="300" height="300" rx="12" fill="none" stroke="#9A6B3F" strokeWidth="8" />
        <text x="28" y="54" fill="#D1FAE5" opacity="0.55" fontSize="14" fontFamily="monospace">
          ∫ f(x) dx = F(x) + C
        </text>
        <text x="195" y="78" fill="#D1FAE5" opacity="0.45" fontSize="13" fontFamily="monospace">
          lim x→0 sin(x)/x = 1
        </text>
        <path d="M 32 250 Q 95 170 160 220 T 288 180" fill="none" stroke="#A7F3D0" strokeWidth="2" strokeDasharray="5 4" opacity="0.4" />
      </svg>
    );
  }
  if (code === "bg_library_sun") {
    return (
      <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="libGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>
        <rect width="320" height="320" fill="url(#libGrad)" />
        <circle cx="264" cy="56" r="34" fill="#FDE68A" opacity="0.85" />
        <rect x="20" y="210" width="280" height="90" rx="8" fill="#F8FAFC" opacity="0.65" />
        <rect x="36" y="226" width="18" height="58" rx="3" fill="#1E40AF" opacity="0.45" />
        <rect x="58" y="232" width="16" height="52" rx="3" fill="#0284C7" opacity="0.45" />
        <rect x="78" y="222" width="18" height="62" rx="3" fill="#D97706" opacity="0.45" />
      </svg>
    );
  }
  if (code === "bg_cosmos_grid") {
    return (
      <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="cosGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>
        <rect width="320" height="320" fill="url(#cosGrad)" />
        <g stroke="#60A5FA" strokeOpacity="0.22" strokeWidth="1">
          <line x1="0" y1="240" x2="320" y2="240" />
          <line x1="0" y1="270" x2="320" y2="270" />
          <line x1="0" y1="300" x2="320" y2="300" />
          <line x1="160" y1="190" x2="20" y2="320" />
          <line x1="160" y1="190" x2="100" y2="320" />
          <line x1="160" y1="190" x2="220" y2="320" />
          <line x1="160" y1="190" x2="300" y2="320" />
        </g>
        <circle cx="52" cy="48" r="2.5" fill="#FDE047" />
        <circle cx="268" cy="64" r="3" fill="#93C5FD" />
        <circle cx="225" cy="36" r="2" fill="#FFFFFF" />
        <circle cx="96" cy="86" r="2" fill="#FDE047" />
        <text x="235" y="102" fill="#93C5FD" opacity="0.5" fontSize="22" fontWeight="bold">π</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="sktGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#CBD5E1" strokeWidth="0.9" />
        </pattern>
      </defs>
      <rect width="320" height="320" fill="#F8FAFC" />
      <rect width="320" height="320" fill="url(#sktGrid)" />
      <ellipse cx="160" cy="272" rx="82" ry="16" fill="#CBD5E1" opacity="0.45" />
    </svg>
  );
}

function MountBackFallbackSvg({ code }: { code: string }) {
  if (code === "mount_paper_plane") {
    return (
      <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
        <polygon points="40,220 278,170 218,266 140,240" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="3" />
        <line x1="40" y1="220" x2="278" y2="170" stroke="#93C5FD" strokeWidth="2" />
      </svg>
    );
  }
  if (code === "mount_cyber_scooter") {
    return (
      <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
        <rect x="64" y="218" width="192" height="44" rx="22" fill="#1E293B" stroke="#38BDF8" strokeWidth="3" />
        <ellipse cx="102" cy="264" rx="22" ry="8" fill="#38BDF8" opacity="0.65" />
        <ellipse cx="218" cy="264" rx="22" ry="8" fill="#38BDF8" opacity="0.65" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g fill="#FEF3C7" stroke="#D97706" strokeWidth="2.5">
        <circle cx="110" cy="242" r="32" />
        <circle cx="158" cy="236" r="38" />
        <circle cx="210" cy="242" r="30" />
      </g>
    </svg>
  );
}

function BaseCharacterFallbackSvg({
  baseCharacter,
  isMounted,
}: {
  baseCharacter: AvatarBaseCharacter;
  isMounted: boolean;
}) {
  const isFemale = baseCharacter === "female";
  const yOffset = isMounted ? -14 : 0;

  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g transform={`translate(0, ${yOffset})`}>
        {isFemale ? (
          <path
            d="M116 112 C110 155, 114 190, 126 196 L194 196 C206 190, 210 155, 204 112 Z"
            fill="#1E293B"
          />
        ) : null}

        {isMounted ? (
          <g>
            <rect x="128" y="218" width="26" height="22" rx="10" fill="#1E293B" />
            <rect x="166" y="218" width="26" height="22" rx="10" fill="#1E293B" />
            <rect x="124" y="232" width="26" height="12" rx="6" fill="#0F172A" />
            <rect x="170" y="232" width="26" height="12" rx="6" fill="#0F172A" />
          </g>
        ) : (
          <g>
            <rect x="136" y="218" width="18" height="46" rx="8" fill="#FDE2C8" />
            <rect x="166" y="218" width="18" height="46" rx="8" fill="#FDE2C8" />
            <rect x="132" y="256" width="24" height="14" rx="6" fill="#1E293B" />
            <rect x="164" y="256" width="24" height="14" rx="6" fill="#1E293B" />
          </g>
        )}

        <path
          d="M122 158 C122 146 138 142 160 142 C182 142 198 146 198 158 L204 218 L116 218 Z"
          fill="#FFFFFF"
          stroke="#1E293B"
          strokeWidth="2.5"
        />
        {isFemale ? (
          <polygon
            points="120,204 200,204 208,232 112,232"
            fill="#1E3A8A"
            stroke="#1E293B"
            strokeWidth="2"
          />
        ) : (
          <rect x="122" y="204" width="76" height="28" rx="4" fill="#1E293B" />
        )}
        <polygon points="148,144 160,162 172,144" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
        <circle cx="160" cy="160" r="5" fill="#1E40AF" />

        <rect x="108" y="158" width="16" height="44" rx="8" fill="#FDE2C8" stroke="#1E293B" strokeWidth="2" />
        <rect x="196" y="158" width="16" height="44" rx="8" fill="#FDE2C8" stroke="#1E293B" strokeWidth="2" />

        <circle cx="160" cy="108" r="38" fill="#FDE2C8" stroke="#1E293B" strokeWidth="2.5" />

        {isFemale ? (
          <path
            d="M120 106 C120 74, 200 74, 200 106 C192 92, 174 88, 160 92 C146 88, 128 92, 120 106 Z"
            fill="#1E293B"
          />
        ) : (
          <path
            d="M122 104 C122 70, 198 70, 198 104 C190 88, 172 82, 160 86 C148 82, 130 88, 122 104 Z"
            fill="#1E293B"
          />
        )}

        <circle cx="146" cy="112" r="4" fill="#1E293B" />
        <circle cx="174" cy="112" r="4" fill="#1E293B" />
        <circle cx="137" cy="120" r="4.5" fill="#FDA4AF" opacity="0.55" />
        <circle cx="183" cy="120" r="4.5" fill="#FDA4AF" opacity="0.55" />
        <path d="M152 124 Q160 132 168 124" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function OutfitFallbackSvg({ code, isMounted }: { code: string; isMounted: boolean }) {
  const yOffset = isMounted ? -14 : 0;
  const fill =
    code === "outfit_wizard_math"
      ? "#4338CA"
      : code === "outfit_blazer_gold"
        ? "#1E3A8A"
        : "#0F172A";
  const accent =
    code === "outfit_wizard_math"
      ? "#FDE047"
      : code === "outfit_blazer_gold"
        ? "#F59E0B"
        : "#60A5FA";

  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g transform={`translate(0, ${yOffset})`}>
        <path
          d="M118 156 C118 144 138 142 160 142 C182 142 202 144 202 156 L208 214 L112 214 Z"
          fill={fill}
          stroke={accent}
          strokeWidth="2.5"
        />
        <text x="152" y="188" fill={accent} fontSize="18" fontWeight="bold">
          {code === "outfit_wizard_math" ? "∫" : code === "outfit_blazer_gold" ? "★" : "SKT"}
        </text>
      </g>
    </svg>
  );
}

function HatFallbackSvg({ code, isMounted }: { code: string; isMounted: boolean }) {
  const yOffset = isMounted ? -14 : 0;
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g transform={`translate(0, ${yOffset})`}>
        {code === "hat_crown_pi" || code === "gold_crown" ? (
          <>
            <polygon
              points="128,74 138,44 160,62 182,44 192,74"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="2.5"
            />
            <text x="154" y="69" fill="#92400E" fontSize="12" fontWeight="bold">π</text>
          </>
        ) : code === "hat_grad_cap" ? (
          <>
            <polygon points="160,42 212,64 160,82 108,64" fill="#1E293B" stroke="#F59E0B" strokeWidth="2" />
            <line x1="204" y1="66" x2="204" y2="92" stroke="#F59E0B" strokeWidth="3" />
          </>
        ) : (
          <>
            <path d="M122 80 C124 54, 196 54, 198 80 Z" fill="#1E40AF" stroke="#1E293B" strokeWidth="2" />
            <rect x="116" y="76" width="96" height="8" rx="4" fill="#1D4ED8" />
          </>
        )}
      </g>
    </svg>
  );
}

function AccessoryFallbackSvg({ code, isMounted }: { code: string; isMounted: boolean }) {
  const yOffset = isMounted ? -14 : 0;
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g transform={`translate(0, ${yOffset})`}>
        {code === "acc_glasses_round" || code === "glasses_round" ? (
          <g fill="none" stroke="#1E293B" strokeWidth="2.5">
            <circle cx="146" cy="112" r="10" fill="#FFFFFF" fillOpacity="0.3" />
            <circle cx="174" cy="112" r="10" fill="#FFFFFF" fillOpacity="0.3" />
            <line x1="156" y1="112" x2="164" y2="112" />
          </g>
        ) : code === "acc_headphones" || code === "headphones" ? (
          <g>
            <path d="M120 110 C120 62, 200 62, 200 110" fill="none" stroke="#1E40AF" strokeWidth="5" />
            <rect x="112" y="102" width="12" height="24" rx="6" fill="#1E293B" />
            <rect x="196" y="102" width="12" height="24" rx="6" fill="#1E293B" />
          </g>
        ) : (
          <g fill="#38BDF8" fillOpacity="0.35" stroke="#0284C7" strokeWidth="2">
            <path d="M112 162 C62 128, 52 178, 108 194 Z" />
            <path d="M208 162 C258 128, 268 178, 212 194 Z" />
          </g>
        )}
      </g>
    </svg>
  );
}

function PetFallbackSvg({ code }: { code: string }) {
  const color =
    code === "pet_dragon_mini"
      ? "#1E40AF"
      : code === "pet_owl_sage"
        ? "#92400E"
        : "#F59E0B";
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
      <g transform="translate(216, 205)">
        <circle cx="32" cy="36" r="24" fill={color} stroke="#1E293B" strokeWidth="2.5" />
        <polygon points="14,20 20,6 28,18" fill={color} stroke="#1E293B" strokeWidth="2" />
        <polygon points="50,20 44,6 36,18" fill={color} stroke="#1E293B" strokeWidth="2" />
        <circle cx="24" cy="34" r="3.5" fill="#FFFFFF" />
        <circle cx="40" cy="34" r="3.5" fill="#FFFFFF" />
        <circle cx="24" cy="34" r="1.8" fill="#1E293B" />
        <circle cx="40" cy="34" r="1.8" fill="#1E293B" />
        <path d="M27 44 Q32 48 37 44" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function AvatarStage({
  baseCharacter,
  equipped,
  size = "lg",
  className,
}: AvatarStageProps) {
  const isMounted = Boolean(equipped.mount);

  // Only render mount front layer when it is explicitly provided AND distinct from imageUrl
  const validMountFrontUrl =
    equipped.mount &&
    equipped.mount.frontImageUrl &&
    equipped.mount.frontImageUrl.trim().length > 0 &&
    equipped.mount.frontImageUrl.trim() !== equipped.mount.imageUrl.trim()
      ? equipped.mount.frontImageUrl.trim()
      : null;

  const sizeClass =
    size === "sm"
      ? "h-40 w-40"
      : size === "md"
        ? "h-56 w-56"
        : "h-64 w-64 sm:h-72 sm:w-72";

  return (
    <div
      className={cn(
        "relative mx-auto overflow-hidden rounded-2xl border-[1.5px] border-[#2B2D2F] bg-[#F8FAFC] shadow-[3px_3px_0_#1E293B]",
        sizeClass,
        className
      )}
    >
      {/* Layer 1 (z-0): Background */}
      {equipped.bg ? (
        <LayerImage
          key={`bg-${equipped.bg.id}-${equipped.bg.imageUrl}`}
          src={equipped.bg.imageUrl}
          alt={equipped.bg.name}
          zIndexClass="z-0"
          objectFit="cover"
          transform={getAvatarLayerTransform(
            "bg",
            isMounted,
            equipped.bg.code,
            equipped.bg.imageUrl
          )}
          fallback={<BgFallbackSvg code={equipped.bg.code} />}
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 z-0">
          <BgFallbackSvg />
        </div>
      )}

      {/* Layer 2 (z-10): Mount Back */}
      {equipped.mount ? (
        <LayerImage
          key={`mount-back-${equipped.mount.id}-${equipped.mount.imageUrl}`}
          src={equipped.mount.imageUrl}
          alt={`${equipped.mount.name} (เลเยอร์หลัง)`}
          zIndexClass="z-10"
          transform={getAvatarLayerTransform(
            "mount_back",
            isMounted,
            equipped.mount.code,
            equipped.mount.imageUrl
          )}
          fallback={<MountBackFallbackSvg code={equipped.mount.code} />}
        />
      ) : null}

      {/* Layer 3 (z-20): Pet */}
      {equipped.pet ? (
        <LayerImage
          key={`pet-${equipped.pet.id}-${equipped.pet.imageUrl}`}
          src={equipped.pet.imageUrl}
          alt={equipped.pet.name}
          zIndexClass="z-20"
          transform={getAvatarLayerTransform(
            "pet",
            isMounted,
            equipped.pet.code,
            equipped.pet.imageUrl
          )}
          fallback={<PetFallbackSvg code={equipped.pet.code} />}
        />
      ) : null}

      {/* Layer 4 (z-30): Base Character (sit when mounted, fallback to stand if *_sit.png missing) */}
      <BaseCharacterLayer
        key={`base-${baseCharacter}-${isMounted ? "sit" : "stand"}`}
        baseCharacter={baseCharacter}
        isMounted={isMounted}
        transform={getAvatarLayerTransform("base", isMounted)}
      />

      {/* Layer 5 (z-40): Outfit */}
      {equipped.outfit ? (
        <LayerImage
          key={`outfit-${equipped.outfit.id}-${equipped.outfit.imageUrl}`}
          src={equipped.outfit.imageUrl}
          alt={equipped.outfit.name}
          zIndexClass="z-40"
          transform={getAvatarLayerTransform(
            "outfit",
            isMounted,
            equipped.outfit.code,
            equipped.outfit.imageUrl
          )}
          fallback={
            <OutfitFallbackSvg
              code={equipped.outfit.code}
              isMounted={isMounted}
            />
          }
        />
      ) : null}

      {/* Layer 6 (z-50): Mount Front (ONLY when distinct & file actually loads; no intrusive fallback) */}
      {equipped.mount && validMountFrontUrl ? (
        <LayerImage
          key={`mount-front-${equipped.mount.id}-${validMountFrontUrl}`}
          src={validMountFrontUrl}
          alt={`${equipped.mount.name} (เลเยอร์หน้า)`}
          zIndexClass="z-50"
          transform={getAvatarLayerTransform(
            "mount_front",
            isMounted,
            equipped.mount.code,
            validMountFrontUrl
          )}
        />
      ) : null}

      {/* Layer 7 (z-[60]): Accessory & Hat */}
      {equipped.accessory ? (
        <LayerImage
          key={`acc-${equipped.accessory.id}-${equipped.accessory.imageUrl}`}
          src={equipped.accessory.imageUrl}
          alt={equipped.accessory.name}
          zIndexClass="z-[60]"
          transform={getAvatarLayerTransform(
            "accessory",
            isMounted,
            equipped.accessory.code,
            equipped.accessory.imageUrl
          )}
          fallback={
            <AccessoryFallbackSvg
              code={equipped.accessory.code}
              isMounted={isMounted}
            />
          }
        />
      ) : null}

      {equipped.hat ? (
        <LayerImage
          key={`hat-${equipped.hat.id}-${equipped.hat.imageUrl}`}
          src={equipped.hat.imageUrl}
          alt={equipped.hat.name}
          zIndexClass="z-[60]"
          transform={getAvatarLayerTransform(
            "hat",
            isMounted,
            equipped.hat.code,
            equipped.hat.imageUrl
          )}
          fallback={
            <HatFallbackSvg code={equipped.hat.code} isMounted={isMounted} />
          }
        />
      ) : null}
    </div>
  );
}
