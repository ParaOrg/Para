import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The design tokens (tokens.css, beside this file), shown as they are named in the
 * Figma file's Primitive and Semantics collections. What this page shows is
 * the CSS actually shipped: each swatch wears the utility class printed
 * under it, so if Figma and code drift apart, this page is where it shows.
 */

function Swatch({ box, token, cls }: { box: string; token: string; cls: string }) {
  return (
    <div className="w-36">
      {/* Bordered and shadowed swatches bring their own edge; only plain fills get the outline. */}
      <div
        className={
          'h-14 rounded-lg ' +
          (/border-|shadow-/.test(box) ? box : 'border border-border-primary ' + box)
        }
      />
      <p className="mt-1.5 text-xs font-medium break-all text-content-primary">{token}</p>
      <p className="font-mono text-[11px] text-content-quaternary">{cls}</p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-sm font-semibold text-content-primary">{title}</h2>
      <div className="flex flex-wrap gap-4">{children}</div>
    </section>
  );
}

/** A colour ramp of small squares, for the primitive families. */
function Ramp({ name, boxes }: { name: string; boxes: { step: string; cls: string }[] }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-content-primary">{name}</p>
      <div className="flex">
        {boxes.map((b) => (
          <div key={b.step} className="w-10">
            <div className={'h-10 ' + b.cls} />
            <p className="mt-0.5 text-center text-[10px] text-content-quaternary">{b.step}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A motion token, played: hovering the row sends the dot across the track. */
function MotionRow({ token, cls, dot }: { token: string; cls: string; dot: string }) {
  return (
    <div className="group flex items-center gap-4 py-1.5">
      <div className="w-48">
        <p className="text-xs font-medium text-content-primary">{token}</p>
        <p className="font-mono text-[11px] text-content-quaternary">{cls}</p>
      </div>
      <div className="h-6 w-80 rounded-full bg-surface-secondary">
        <div
          className={
            'size-6 rounded-full bg-content-primary transition-transform group-hover:translate-x-74 ' +
            dot
          }
        />
      </div>
    </div>
  );
}

function TokensPage() {
  return (
    <div className="max-w-4xl bg-surface p-8">
      <h1 className="mb-1 text-lg font-semibold text-content-primary">Tokens</h1>
      <p className="mb-8 text-sm text-content-tertiary">
        Mirrored from the Figma variables. Semantics first — designs speak these — then the custom
        primitives; every other primitive is Tailwind&rsquo;s own palette.
      </p>

      <Group title="Content — what is written">
        <div className="w-full rounded-lg border border-border-primary bg-surface p-4">
          <p className="text-content-primary">Content/primary · text-content-primary</p>
          <p className="text-content-secondary">Content/secondary · text-content-secondary</p>
          <p className="text-content-tertiary">Content/tertiary · text-content-tertiary</p>
          <p className="text-content-quaternary">Content/quaternary · text-content-quaternary</p>
          <p className="text-content-disabled">Content/disabled · text-content-disabled</p>
          <p className="text-content-error">Content/error · text-content-error</p>
          <p className="text-text-error">text/text-error · text-text-error</p>
          <p className="text-content-success">Content/success · text-content-success</p>
          <p className="text-content-warning">
            Content/warning (provisional) · text-content-warning
          </p>
        </div>
        <div className="w-full rounded-lg bg-neutral-900 p-4">
          <p className="text-content-inverse">Content/inverse · text-content-inverse</p>
          <p className="text-content-inverse-secondary">
            Content/inverse-secondary · text-content-inverse-secondary
          </p>
        </div>
      </Group>

      <Group title="Border">
        <Swatch
          box="border-3 border-border-primary bg-surface"
          token="Border/primary"
          cls="border-border-primary"
        />
        <Swatch
          box="border-3 border-border-secondary bg-surface"
          token="Border/secondary"
          cls="border-border-secondary"
        />
        <Swatch
          box="border-3 border-border-tertiary bg-surface"
          token="Border/tertiary"
          cls="border-border-tertiary"
        />
        <Swatch
          box="border-3 border-border-error bg-surface"
          token="Border/error"
          cls="border-border-error"
        />
        <Swatch
          box="border-3 border-border-plain bg-surface-quaternary"
          token="Border/plain"
          cls="border-border-plain"
        />
      </Group>

      <Group title="Background">
        <Swatch box="bg-surface" token="Background/surface" cls="bg-surface" />
        <Swatch box="bg-surface-secondary" token="…/surface-secondary" cls="bg-surface-secondary" />
        <Swatch box="bg-surface-tertiary" token="…/surface-tertiary" cls="bg-surface-tertiary" />
        <Swatch
          box="bg-surface-quaternary"
          token="…/surface-quaternary"
          cls="bg-surface-quaternary"
        />
        <Swatch box="bg-surface-error" token="…/surface-error" cls="bg-surface-error" />
        <Swatch box="bg-surface-success" token="…/surface-success" cls="bg-surface-success" />
        <Swatch box="bg-surface-inverse" token="…/surface-inverse" cls="bg-surface-inverse" />
        <Swatch
          box="bg-surface-transparent"
          token="…/surface-transparent"
          cls="bg-surface-transparent"
        />
        <Swatch
          box="bg-surface-transparent-inverse"
          token="…/surface-transparent-inverse"
          cls="bg-surface-transparent-inverse"
        />
        <Swatch
          box="bg-surface-transparent-secondary"
          token="…/surface-transparent-secondary"
          cls="bg-surface-transparent-secondary"
        />
      </Group>

      <Group title="Gradient">
        <Swatch
          box="bg-(image:--gradient-bottom-toolbar)"
          token="Gradient/bottom-toolbar"
          cls="bg-(image:--gradient-bottom-toolbar)"
        />
        <Swatch
          box="bg-(image:--gradient-signboard)"
          token="Gradient/signboard"
          cls="bg-(image:--gradient-signboard)"
        />
      </Group>

      <Group title="Card — End and Start (red and green)">
        <Swatch box="bg-trip-start" token="trip-start (a trip's Start)" cls="bg-trip-start" />
        <Swatch box="bg-trip-end" token="trip-end (a trip's End)" cls="bg-trip-end" />
        <Swatch
          box="bg-card-red-surface border-3 border-card-red-border-primary"
          token="Card/red"
          cls="bg-card-red-surface"
        />
        <Swatch
          box="bg-card-red-surface-pale"
          token="Card/red/surface-pale"
          cls="bg-card-red-surface-pale"
        />
        <Swatch
          box="bg-card-red-timeline-surface"
          token="Card/red/Timeline"
          cls="bg-card-red-timeline-surface"
        />
      </Group>

      <Group title="Card — the modes (RouteCard, 4629:22776)">
        <Swatch
          box="bg-card-jeep-surface border-y-3 border-card-jeep-surface-border"
          token="Card/Jeep/Jeep-surface"
          cls="bg-card-jeep-surface"
        />
        <Swatch
          box="bg-card-jeep-surface-secondary"
          token="Card/Jeep/Jeep-surface-secondary"
          cls="bg-card-jeep-surface-secondary"
        />
        <Swatch
          box="bg-card-jeep-surface-border"
          token="Card/Jeep/Jeep-surface-border"
          cls="bg-card-jeep-surface-border"
        />
        <Swatch
          box="bg-card-jeep-on-surface"
          token="Card/Jeep/Jeep-on-surface"
          cls="bg-card-jeep-on-surface"
        />
        <Swatch
          box="bg-card-uv-express-surface border-y-3 border-card-uv-express-surface-border"
          token="Card/UVExpress/UVExpress-surface"
          cls="bg-card-uv-express-surface"
        />
        <Swatch
          box="bg-card-uv-express-surface-secondary"
          token="Card/UVExpress/UVExpress-surface-secondary"
          cls="bg-card-uv-express-surface-secondary"
        />
        <Swatch
          box="bg-card-uv-express-surface-border"
          token="Card/UVExpress/UVExpress-surface-border"
          cls="bg-card-uv-express-surface-border"
        />
        <Swatch
          box="bg-card-uv-express-on-surface"
          token="Card/UVExpress/UVExpress-on-surface"
          cls="bg-card-uv-express-on-surface"
        />
        <Swatch
          box="bg-card-ejeep-surface border-y-3 border-card-ejeep-surface-border"
          token="Card/Ejeep/Ejeep-surface"
          cls="bg-card-ejeep-surface"
        />
        <Swatch
          box="bg-card-ejeep-surface-secondary"
          token="Card/Ejeep/Ejeep-surface-secondary"
          cls="bg-card-ejeep-surface-secondary"
        />
        <Swatch
          box="bg-card-ejeep-surface-border"
          token="Card/Ejeep/Ejeep-surface-border"
          cls="bg-card-ejeep-surface-border"
        />
        <Swatch
          box="bg-card-ejeep-on-surface"
          token="Card/Ejeep/Ejeep-on-surface"
          cls="bg-card-ejeep-on-surface"
        />
        <Swatch
          box="bg-card-bus-surface border-y-3 border-card-bus-surface-border"
          token="Card/Bus/Bus-surface"
          cls="bg-card-bus-surface"
        />
        <Swatch
          box="bg-card-bus-surface-secondary"
          token="Card/Bus/Bus-surface-secondary"
          cls="bg-card-bus-surface-secondary"
        />
        <Swatch
          box="bg-card-bus-surface-border"
          token="Card/Bus/Bus-surface-border"
          cls="bg-card-bus-surface-border"
        />
        <Swatch
          box="bg-card-bus-on-surface"
          token="Card/Bus/Bus-on-surface"
          cls="bg-card-bus-on-surface"
        />
      </Group>

      <Group title="Error actions">
        <Swatch box="bg-error-surface" token="Error/surface" cls="bg-error-surface" />
        <Swatch
          box="bg-error-surface-secondary"
          token="Error/surface-secondary"
          cls="bg-error-surface-secondary"
        />
      </Group>

      <Group title="Brand">
        <Swatch box="bg-brand-surface" token="Brand/surface" cls="bg-brand-surface" />
        <Swatch
          box="bg-brand-surface-secondary"
          token="Brand/surface-secondary"
          cls="bg-brand-surface-secondary"
        />
        <Swatch
          box="border-3 border-brand-border bg-surface"
          token="Brand/border"
          cls="border-brand-border"
        />
        <Swatch
          box="bg-brand-surface-pale"
          token="Brand/surface-pale"
          cls="bg-brand-surface-pale"
        />
      </Group>

      <Group title="Components">
        <Swatch
          box="bg-components-tooltip-surface"
          token="Components/Tooltip/surface"
          cls="bg-components-tooltip-surface"
        />
      </Group>

      <Group title="Map — the route lines and hintuans (the map paints them from map-colours.ts)">
        <Swatch
          box="bg-map-route-line-surface-default"
          token="Map/RouteLine/surface-default"
          cls="bg-map-route-line-surface-default"
        />
        <Swatch
          box="bg-map-route-line-surface-selected"
          token="Map/RouteLine/surface-selected"
          cls="bg-map-route-line-surface-selected"
        />
        <Swatch
          box="bg-map-route-line-arrow-rest"
          token="Map/RouteLine/Arrow/Rest"
          cls="bg-map-route-line-arrow-rest"
        />
        <Swatch
          box="bg-map-route-line-arrow-inverse"
          token="Map/RouteLine/Arrow/Inverse"
          cls="bg-map-route-line-arrow-inverse"
        />
        <Swatch
          box="bg-map-route-line-casing"
          token="Map/RouteLine/casing"
          cls="bg-map-route-line-casing"
        />
        <Swatch
          box="bg-map-route-line-hintuan-surface-default"
          token="Map/RouteLine/Hintuan/surface-default"
          cls="bg-map-route-line-hintuan-surface-default"
        />
        <Swatch
          box="bg-map-overlay-card-hintuan-surface/30 border-3 border-map-overlay-card-hintuan-content"
          token="Map/OverlayCard/Hintuan (30%)"
          cls="bg-map-overlay-card-hintuan-surface"
        />
        <Swatch
          box="bg-map-overlay-card-hintuan-surface-selected/60"
          token="…/Hintuan/surface-selected (60%)"
          cls="bg-map-overlay-card-hintuan-surface-selected"
        />
        <Swatch
          box="bg-map-overlay-card-hintuan-content"
          token="…/Hintuan/content"
          cls="bg-map-overlay-card-hintuan-content"
        />
        <Swatch
          box="bg-map-overlay-card-terminal-surface/25 border-3 border-map-overlay-card-terminal-border"
          token="Map/OverlayCard/Terminal (25%)"
          cls="bg-map-overlay-card-terminal-surface"
        />
        <Swatch
          box="bg-map-overlay-card-terminal-content"
          token="…/Terminal/content"
          cls="bg-map-overlay-card-terminal-content"
        />
        <Swatch
          box="bg-map-hotspots-card-hintuan-surface border-3 border-map-hotspots-card-hintuan-border-primary"
          token="Map/HotspotsCard/Hintuan"
          cls="bg-map-hotspots-card-hintuan-surface"
        />
        <Swatch
          box="bg-map-hotspots-card-terminal-surface border-3 border-map-hotspots-card-terminal-border-primary"
          token="Map/HotspotsCard/Terminal"
          cls="bg-map-hotspots-card-terminal-surface"
        />
        <Swatch
          box="bg-map-pin-terminal-surface"
          token="Map/Pin/Terminal/surface"
          cls="bg-map-pin-terminal-surface"
        />
        <Swatch
          box="bg-map-pin-hintuan-surface"
          token="Map/Pin/Hintuan/surface"
          cls="bg-map-pin-hintuan-surface"
        />
        <Swatch
          box="bg-map-locator-indicator-overlay-surface/15 border-[0.6px] border-map-locator-indicator-overlay-border/75"
          token="Map/LocatorIndicatorOverlay (15%, border 75%)"
          cls="bg-map-locator-indicator-overlay-surface"
        />
        <Swatch box="bg-map-trail-lakad" token="Map/Trail/lakad" cls="bg-map-trail-lakad" />
        <Swatch
          box="bg-map-trail-recording"
          token="Map/Trail/recording"
          cls="bg-map-trail-recording"
        />
      </Group>

      <Group title="Map — the train lines, LRT-1, LRT-2 and MRT-3 (in map-colours.ts, for the map to paint)">
        <Swatch
          box="bg-map-rail-light-rail-way-one-surface border-3 border-map-rail-light-rail-way-one-border-primary"
          token="Map/Rail/LightRailWayOne"
          cls="bg-map-rail-light-rail-way-one-surface"
        />
        <Swatch
          box="bg-map-rail-light-rail-way-one-surface-pale"
          token="…/LightRailWayOne/surface-pale"
          cls="bg-map-rail-light-rail-way-one-surface-pale"
        />
        <Swatch
          box="bg-map-rail-light-rail-way-one-timeline-surface"
          token="…/LightRailWayOne/Timeline"
          cls="bg-map-rail-light-rail-way-one-timeline-surface"
        />
        <Swatch
          box="bg-map-rail-light-rail-way-two-surface border-3 border-map-rail-light-rail-way-two-border-primary"
          token="Map/Rail/LightRailWayTwo"
          cls="bg-map-rail-light-rail-way-two-surface"
        />
        <Swatch
          box="bg-map-rail-light-rail-way-two-surface-pale"
          token="…/LightRailWayTwo/surface-pale"
          cls="bg-map-rail-light-rail-way-two-surface-pale"
        />
        <Swatch
          box="bg-map-rail-light-rail-way-two-timeline-surface"
          token="…/LightRailWayTwo/Timeline"
          cls="bg-map-rail-light-rail-way-two-timeline-surface"
        />
        <Swatch
          box="bg-map-rail-metro-rail-way-three-surface border-3 border-map-rail-metro-rail-way-three-border-primary"
          token="Map/Rail/MetroRailWayThree"
          cls="bg-map-rail-metro-rail-way-three-surface"
        />
        <Swatch
          box="bg-map-rail-metro-rail-way-three-surface-pale"
          token="…/MetroRailWayThree/surface-pale"
          cls="bg-map-rail-metro-rail-way-three-surface-pale"
        />
        <Swatch
          box="bg-map-rail-metro-rail-way-three-timeline-surface"
          token="…/MetroRailWayThree/Timeline"
          cls="bg-map-rail-metro-rail-way-three-timeline-surface"
        />
        <Swatch
          box="bg-surface border-3 border-map-rail-metro-rail-way-three-station-border"
          token="…/MetroRailWayThree/Station/border"
          cls="border-map-rail-metro-rail-way-three-station-border"
        />
        <Swatch
          box="bg-map-ferry-surface border-3 border-map-ferry-border-primary"
          token="Map/Ferry"
          cls="bg-map-ferry-surface"
        />
        <Swatch
          box="bg-map-ferry-surface-pale"
          token="…/Ferry/surface-pale"
          cls="bg-map-ferry-surface-pale"
        />
        <Swatch
          box="bg-map-ferry-timeline-surface"
          token="…/Ferry/Timeline"
          cls="bg-map-ferry-timeline-surface"
        />
      </Group>

      <Group title="Map — the establishments' markers (in establishment-colours.ts, for the map to paint)">
        <Swatch
          box="bg-map-establishment-food-surface"
          token="Map/Establishment/Food/surface"
          cls="bg-map-establishment-food-surface"
        />
        <Swatch
          box="bg-map-establishment-shopping-surface"
          token="…/Shopping/surface"
          cls="bg-map-establishment-shopping-surface"
        />
        <Swatch
          box="bg-map-establishment-mall-surface"
          token="…/Mall/surface"
          cls="bg-map-establishment-mall-surface"
        />
        <Swatch
          box="bg-map-establishment-money-surface"
          token="…/Money/surface"
          cls="bg-map-establishment-money-surface"
        />
        <Swatch
          box="bg-map-establishment-health-surface"
          token="…/Health/surface"
          cls="bg-map-establishment-health-surface"
        />
        <Swatch
          box="bg-map-establishment-education-surface"
          token="…/Education/surface"
          cls="bg-map-establishment-education-surface"
        />
        <Swatch
          box="bg-map-establishment-transport-surface"
          token="…/Transport/surface"
          cls="bg-map-establishment-transport-surface"
        />
        <Swatch
          box="bg-map-establishment-services-surface"
          token="…/Services/surface"
          cls="bg-map-establishment-services-surface"
        />
        <Swatch
          box="bg-map-establishment-safety-surface"
          token="…/Safety/surface"
          cls="bg-map-establishment-safety-surface"
        />
        <Swatch
          box="bg-map-establishment-park-surface"
          token="…/Park/surface"
          cls="bg-map-establishment-park-surface"
        />
      </Group>

      <Group title="Map — the establishments' names, a darker shade of each marker (establishment-colours.ts)">
        <Swatch
          box="bg-map-establishment-food-content"
          token="Map/Establishment/Food/content"
          cls="bg-map-establishment-food-content"
        />
        <Swatch
          box="bg-map-establishment-shopping-content"
          token="…/Shopping/content"
          cls="bg-map-establishment-shopping-content"
        />
        <Swatch
          box="bg-map-establishment-mall-content"
          token="…/Mall/content"
          cls="bg-map-establishment-mall-content"
        />
        <Swatch
          box="bg-map-establishment-money-content"
          token="…/Money/content"
          cls="bg-map-establishment-money-content"
        />
        <Swatch
          box="bg-map-establishment-health-content"
          token="…/Health/content"
          cls="bg-map-establishment-health-content"
        />
        <Swatch
          box="bg-map-establishment-education-content"
          token="…/Education/content"
          cls="bg-map-establishment-education-content"
        />
        <Swatch
          box="bg-map-establishment-transport-content"
          token="…/Transport/content"
          cls="bg-map-establishment-transport-content"
        />
        <Swatch
          box="bg-map-establishment-services-content"
          token="…/Services/content"
          cls="bg-map-establishment-services-content"
        />
        <Swatch
          box="bg-map-establishment-safety-content"
          token="…/Safety/content"
          cls="bg-map-establishment-safety-content"
        />
        <Swatch
          box="bg-map-establishment-park-content"
          token="…/Park/content"
          cls="bg-map-establishment-park-content"
        />
      </Group>

      <Group title="Map — the basemap's areas, names and roads (in basemap-colours.ts, for the map to paint)">
        <Swatch
          box="bg-map-area-mall-surface"
          token="Map/Area/Mall/surface"
          cls="bg-map-area-mall-surface"
        />
        <Swatch
          box="bg-map-area-commercial-surface"
          token="…/Commercial/surface"
          cls="bg-map-area-commercial-surface"
        />
        <Swatch
          box="bg-map-area-university-surface"
          token="…/University/surface"
          cls="bg-map-area-university-surface"
        />
        <Swatch
          box="bg-map-area-hospital-surface"
          token="…/Hospital/surface"
          cls="bg-map-area-hospital-surface"
        />
        <Swatch
          box="bg-map-label-street-content-minor"
          token="Map/Label/Street/content-minor"
          cls="bg-map-label-street-content-minor"
        />
        <Swatch
          box="bg-map-label-street-content-major"
          token="…/Street/content-major"
          cls="bg-map-label-street-content-major"
        />
        <Swatch
          box="bg-map-label-district-content"
          token="Map/Label/District/content"
          cls="bg-map-label-district-content"
        />
        <Swatch box="bg-map-label-halo" token="Map/Label/halo" cls="bg-map-label-halo" />
        <Swatch
          box="bg-map-road-band-surface"
          token="Map/Road/Band/surface"
          cls="bg-map-road-band-surface"
        />
      </Group>

      <Group title="Border width">
        <Swatch
          box="border-0-6 border-border-primary bg-surface"
          token="border-width/0-6"
          cls="border-0-6"
        />
        <Swatch
          box="border-1-5 border-border-primary bg-surface"
          token="1.5 px (no variable in Figma)"
          cls="border-1-5"
        />
      </Group>

      <Group title="Motion — hover a row to play it">
        {/* Classes written out whole: Tailwind cannot see a built name. */}
        <div className="w-full rounded-lg border border-border-primary bg-surface p-4">
          <MotionRow token="ease/enter" cls="ease-enter" dot="duration-slow ease-enter" />
          <MotionRow token="ease/exit" cls="ease-exit" dot="duration-slow ease-exit" />
          <MotionRow token="ease/move" cls="ease-move" dot="duration-slow ease-move" />
          <MotionRow
            token="duration/instant · 100ms"
            cls="duration-instant"
            dot="duration-instant ease-enter"
          />
          <MotionRow
            token="duration/quick · 150ms"
            cls="duration-quick"
            dot="duration-quick ease-enter"
          />
          <MotionRow
            token="duration/base · 200ms"
            cls="duration-base"
            dot="duration-base ease-enter"
          />
          <MotionRow
            token="duration/gentle · 300ms"
            cls="duration-gentle"
            dot="duration-gentle ease-enter"
          />
          <MotionRow
            token="duration/turn · 500ms"
            cls="duration-turn"
            dot="duration-turn ease-enter"
          />
          <MotionRow
            token="duration/slow · 450ms"
            cls="duration-slow"
            dot="duration-slow ease-enter"
          />
          <MotionRow
            token="delay/tooltip · 800ms"
            cls="delay-tooltip"
            dot="delay-tooltip duration-base ease-enter"
          />
        </div>
      </Group>

      <Group title="Shadow — the Figma effect styles">
        {/* Each tile wears its shadow on the fill it was drawn for. */}
        <Swatch
          box="rounded-full bg-surface-tertiary shadow-special-button-rest"
          token="InnerShadow/SpecialButtonRest"
          cls="shadow-special-button-rest"
        />
        <Swatch
          box="rounded-full bg-surface-tertiary shadow-special-button-hover"
          token="InnerShadow/SpecialButtonHover"
          cls="shadow-special-button-hover"
        />
        <Swatch
          box="rounded-full bg-surface-quaternary shadow-special-button-pressed"
          token="InnerShadow/SpecialButtonPressed"
          cls="shadow-special-button-pressed"
        />
        <Swatch
          box="rounded-full bg-brand-surface shadow-primary-button-rest"
          token="PrimaryButton/PrimaryButtonRest"
          cls="shadow-primary-button-rest"
        />
        <Swatch
          box="rounded-full bg-brand-surface shadow-primary-button-hover"
          token="PrimaryButton/PrimaryButtonHover"
          cls="shadow-primary-button-hover"
        />
        <Swatch
          box="rounded-full bg-brand-surface-secondary shadow-primary-button-pressed"
          token="PrimaryButton/PrimaryButtonPressed"
          cls="shadow-primary-button-pressed"
        />
        <Swatch
          box="bg-card-red-surface shadow-route-card-primary"
          token="Route/RouteCardPrimary"
          cls="shadow-route-card-primary"
        />
        <Swatch
          box="bg-card-red-surface shadow-route-card-primary-selected"
          token="Route/RouteCardPrimarySelected"
          cls="shadow-route-card-primary-selected"
        />
        <Swatch
          box="bg-card-uv-express-surface shadow-route-card-inverse"
          token="Route/RouteCardInverse"
          cls="shadow-route-card-inverse"
        />
        <Swatch
          box="bg-card-uv-express-surface shadow-route-card-inverse-selected"
          token="Route/RouteCardInverseSelected (not in Figma)"
          cls="shadow-route-card-inverse-selected"
        />
        <Swatch
          box="rounded-full bg-card-red-surface shadow-selected-hintuan-route-title"
          token="Map/SelectedHintuanRouteTitle"
          cls="shadow-selected-hintuan-route-title"
        />
        <Swatch
          box="rounded-full bg-surface shadow-locator-dot-shadow"
          token="LocatorDotShadow"
          cls="shadow-locator-dot-shadow"
        />
        <Swatch box="bg-surface shadow-large" token="shadow-large" cls="shadow-large" />
        <Swatch
          box="rounded-3xl bg-card-jeep-surface shadow-route-stops-card-jeep"
          token="RouteStopsCardShadow"
          cls="shadow-route-stops-card-jeep"
        />
      </Group>

      <Group title="Type — Livvic">
        <div className="w-full rounded-lg border border-border-primary bg-surface p-4">
          <p className="text-lg text-content-primary">
            Livvic Regular — Tala to SM Fairview, ₱14 the first 4 km
          </p>
          <p className="text-lg font-medium text-content-primary">
            Livvic Medium — Tala to SM Fairview
          </p>
          <p className="text-lg font-semibold text-content-primary">
            Livvic SemiBold — Tala to SM Fairview
          </p>
          <p className="text-lg font-bold text-content-primary">
            Livvic Bold — Novaliches, a trip&rsquo;s origin
          </p>
          <p className="text-lg font-black text-content-primary">
            Livvic Black — Novaliches (Bayan)
          </p>
          <p className="mt-1 font-mono text-[11px] text-content-quaternary">
            the default sans · font-medium · font-semibold · font-bold · font-black
          </p>
          <p className="mt-3 font-sn-pro text-base/6 font-semibold text-content-primary">
            text-base/6 — font/size/base, 17 on 24: a route card&rsquo;s rows
          </p>
          <p className="font-sn-pro text-3xl font-bold text-content-primary">
            text-3xl — font/size/3xl, 28
          </p>
        </div>
      </Group>

      <Group title="Custom primitives — the families Tailwind lacks">
        <div className="flex flex-col gap-4">
          {/* Literal class lists: Tailwind only generates classes it can read. */}
          <Ramp
            name="mauve"
            boxes={[
              { step: '50', cls: 'bg-mauve-50' },
              { step: '100', cls: 'bg-mauve-100' },
              { step: '200', cls: 'bg-mauve-200' },
              { step: '300', cls: 'bg-mauve-300' },
              { step: '400', cls: 'bg-mauve-400' },
              { step: '500', cls: 'bg-mauve-500' },
              { step: '600', cls: 'bg-mauve-600' },
              { step: '700', cls: 'bg-mauve-700' },
              { step: '800', cls: 'bg-mauve-800' },
              { step: '900', cls: 'bg-mauve-900' },
              { step: '950', cls: 'bg-mauve-950' },
            ]}
          />
          <Ramp
            name="parabrand"
            boxes={[
              { step: '50', cls: 'bg-parabrand-50' },
              { step: '100', cls: 'bg-parabrand-100' },
              { step: '200', cls: 'bg-parabrand-200' },
              { step: '300', cls: 'bg-parabrand-300' },
              { step: '400', cls: 'bg-parabrand-400' },
              { step: '500', cls: 'bg-parabrand-500' },
              { step: '600', cls: 'bg-parabrand-600' },
              { step: '700', cls: 'bg-parabrand-700' },
              { step: '800', cls: 'bg-parabrand-800' },
              { step: '900', cls: 'bg-parabrand-900' },
              { step: '950', cls: 'bg-parabrand-950' },
            ]}
          />
          <Ramp
            name="olive"
            boxes={[
              { step: '50', cls: 'bg-olive-50' },
              { step: '100', cls: 'bg-olive-100' },
              { step: '200', cls: 'bg-olive-200' },
              { step: '300', cls: 'bg-olive-300' },
              { step: '400', cls: 'bg-olive-400' },
              { step: '500', cls: 'bg-olive-500' },
              { step: '600', cls: 'bg-olive-600' },
              { step: '700', cls: 'bg-olive-700' },
              { step: '800', cls: 'bg-olive-800' },
              { step: '900', cls: 'bg-olive-900' },
              { step: '950', cls: 'bg-olive-950' },
            ]}
          />
          <Ramp
            name="mist"
            boxes={[
              { step: '50', cls: 'bg-mist-50' },
              { step: '100', cls: 'bg-mist-100' },
              { step: '200', cls: 'bg-mist-200' },
              { step: '300', cls: 'bg-mist-300' },
              { step: '400', cls: 'bg-mist-400' },
              { step: '500', cls: 'bg-mist-500' },
              { step: '600', cls: 'bg-mist-600' },
              { step: '700', cls: 'bg-mist-700' },
              { step: '800', cls: 'bg-mist-800' },
              { step: '900', cls: 'bg-mist-900' },
              { step: '950', cls: 'bg-mist-950' },
            ]}
          />
          <Ramp
            name="taupe"
            boxes={[
              { step: '50', cls: 'bg-taupe-50' },
              { step: '100', cls: 'bg-taupe-100' },
              { step: '200', cls: 'bg-taupe-200' },
              { step: '300', cls: 'bg-taupe-300' },
              { step: '400', cls: 'bg-taupe-400' },
              { step: '500', cls: 'bg-taupe-500' },
              { step: '600', cls: 'bg-taupe-600' },
              { step: '700', cls: 'bg-taupe-700' },
              { step: '800', cls: 'bg-taupe-800' },
              { step: '900', cls: 'bg-taupe-900' },
              { step: '950', cls: 'bg-taupe-950' },
            ]}
          />
          <Ramp
            name="light-rail-way-one"
            boxes={[
              { step: '50', cls: 'bg-light-rail-way-one-50' },
              { step: '100', cls: 'bg-light-rail-way-one-100' },
              { step: '200', cls: 'bg-light-rail-way-one-200' },
              { step: '300', cls: 'bg-light-rail-way-one-300' },
              { step: '400', cls: 'bg-light-rail-way-one-400' },
              { step: '500', cls: 'bg-light-rail-way-one-500' },
              { step: '600', cls: 'bg-light-rail-way-one-600' },
              { step: '700', cls: 'bg-light-rail-way-one-700' },
              { step: '800', cls: 'bg-light-rail-way-one-800' },
              { step: '900', cls: 'bg-light-rail-way-one-900' },
              { step: '950', cls: 'bg-light-rail-way-one-950' },
            ]}
          />
          <Ramp
            name="light-rail-way-two"
            boxes={[
              { step: '50', cls: 'bg-light-rail-way-two-50' },
              { step: '100', cls: 'bg-light-rail-way-two-100' },
              { step: '200', cls: 'bg-light-rail-way-two-200' },
              { step: '300', cls: 'bg-light-rail-way-two-300' },
              { step: '400', cls: 'bg-light-rail-way-two-400' },
              { step: '500', cls: 'bg-light-rail-way-two-500' },
              { step: '600', cls: 'bg-light-rail-way-two-600' },
              { step: '700', cls: 'bg-light-rail-way-two-700' },
              { step: '800', cls: 'bg-light-rail-way-two-800' },
              { step: '900', cls: 'bg-light-rail-way-two-900' },
              { step: '950', cls: 'bg-light-rail-way-two-950' },
            ]}
          />
          <Ramp
            name="metro-rail-way-three"
            boxes={[
              { step: '50', cls: 'bg-metro-rail-way-three-50' },
              { step: '100', cls: 'bg-metro-rail-way-three-100' },
              { step: '200', cls: 'bg-metro-rail-way-three-200' },
              { step: '300', cls: 'bg-metro-rail-way-three-300' },
              { step: '400', cls: 'bg-metro-rail-way-three-400' },
              { step: '500', cls: 'bg-metro-rail-way-three-500' },
              { step: '600', cls: 'bg-metro-rail-way-three-600' },
              { step: '700', cls: 'bg-metro-rail-way-three-700' },
              { step: '800', cls: 'bg-metro-rail-way-three-800' },
              { step: '900', cls: 'bg-metro-rail-way-three-900' },
              { step: '950', cls: 'bg-metro-rail-way-three-950' },
            ]}
          />
          <Ramp
            name="ferry"
            boxes={[
              { step: '50', cls: 'bg-ferry-50' },
              { step: '100', cls: 'bg-ferry-100' },
              { step: '200', cls: 'bg-ferry-200' },
              { step: '300', cls: 'bg-ferry-300' },
              { step: '400', cls: 'bg-ferry-400' },
              { step: '500', cls: 'bg-ferry-500' },
              { step: '600', cls: 'bg-ferry-600' },
              { step: '700', cls: 'bg-ferry-700' },
              { step: '800', cls: 'bg-ferry-800' },
              { step: '900', cls: 'bg-ferry-900' },
              { step: '950', cls: 'bg-ferry-950' },
            ]}
          />
          <Ramp
            name="map-establishment"
            boxes={[
              { step: 'food', cls: 'bg-map-establishment-food' },
              { step: 'shop', cls: 'bg-map-establishment-shopping' },
              { step: 'mall', cls: 'bg-map-establishment-mall' },
              { step: 'money', cls: 'bg-map-establishment-money' },
              { step: 'health', cls: 'bg-map-establishment-health' },
              { step: 'edu', cls: 'bg-map-establishment-education' },
              { step: 'trans', cls: 'bg-map-establishment-transport' },
              { step: 'serv', cls: 'bg-map-establishment-services' },
              { step: 'safety', cls: 'bg-map-establishment-safety' },
              { step: 'park', cls: 'bg-map-establishment-park' },
            ]}
          />
          <Ramp
            name="map-establishment/…-content (in code: map-…-content)"
            boxes={[
              { step: 'food', cls: 'bg-map-food-content' },
              { step: 'shop', cls: 'bg-map-shopping-content' },
              { step: 'mall', cls: 'bg-map-mall-content' },
              { step: 'money', cls: 'bg-map-money-content' },
              { step: 'health', cls: 'bg-map-health-content' },
              { step: 'edu', cls: 'bg-map-education-content' },
              { step: 'trans', cls: 'bg-map-transport-content' },
              { step: 'serv', cls: 'bg-map-services-content' },
              { step: 'park', cls: 'bg-map-park-content' },
            ]}
          />
          <Ramp
            name="map-area, map-label (halo: map-halo), map-road"
            boxes={[
              { step: 'mall', cls: 'bg-map-area-mall' },
              { step: 'comm', cls: 'bg-map-area-commercial' },
              { step: 'univ', cls: 'bg-map-area-university' },
              { step: 'hosp', cls: 'bg-map-area-hospital' },
              { step: 'minor', cls: 'bg-map-label-street-minor' },
              { step: 'major', cls: 'bg-map-label-street-major' },
              { step: 'dist', cls: 'bg-map-label-district' },
              { step: 'halo', cls: 'bg-map-halo' },
              { step: 'band', cls: 'bg-map-road-band' },
            ]}
          />
          <Ramp
            name="neutral (with the custom 150)"
            boxes={[
              { step: '100', cls: 'bg-neutral-100' },
              { step: '150', cls: 'bg-neutral-150' },
              { step: '200', cls: 'bg-neutral-200' },
            ]}
          />
        </div>
      </Group>
    </div>
  );
}

const meta = {
  title: 'DesignSystem/Foundation/Tokens',
  component: TokensPage,
} satisfies Meta<typeof TokensPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tokens: Story = {};
