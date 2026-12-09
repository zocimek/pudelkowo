import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useOverlayContainer } from './base/useOverlayContainer'
import { ChevronDown, Layers, Menu } from 'lucide-react'
import { learnerCopy } from '../locales/learner'
import { catalogs, type Locale } from '../locales'
import {
  learnerRoutes,
  type LearnerLinks,
  type LearnerSection,
  type Destination,
} from '../design-system/learner/navigation'
import { Button } from './base/Button'

const navigationPopup = '[role="menu"],[role="listbox"]'

export type HeaderProps = {
  page: LearnerSection | 'playground' | 'exercises'
  locale: Locale
  onLanguageChange: (locale: Locale, interactive: boolean) => void
  links?: LearnerLinks
  publicNavigation?: boolean
  profileLabel?: string
  appearanceControl?: ReactNode
  languagePending?: boolean
}

export function Header({
  page,
  locale,
  onLanguageChange,
  links,
  profileLabel,
  appearanceControl,
  languagePending,
  publicNavigation = false,
}: HeaderProps) {
  const t = learnerCopy[locale]
  const target = { ...learnerRoutes, ...links }
  const current =
    page === 'playground' ? 'lab' : page === 'exercises' ? 'library' : page
  const id = useId()
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const mobile = useRef<HTMLButtonElement>(null)
  const { triggerRef, container } = useOverlayContainer()
  function closeMenus() {
    setOpen(false)
  }
  useEffect(() => {
    if (!open) return
    const element = header.current!
    function dismissOutside(event: Event) {
      const target = event.target as Element
      if (!element.contains(target) && !target.closest(navigationPopup)) {
        setOpen(false)
      }
    }
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('pointerdown', dismissOutside)
    return () => {
      document.removeEventListener('focusin', dismissOutside)
      document.removeEventListener('pointerdown', dismissOutside)
    }
  }, [open])
  const routeLabels = publicNavigation
    ? {
        ...t,
        lab: catalogs[locale].pages.playground.title,
        library: catalogs[locale].pages.exercises.title,
        progress: catalogs[locale].pages.progress.title,
        account: catalogs[locale].signIn,
      }
    : t
  const primary = publicNavigation
    ? (['lab', 'library', 'progress'] as const)
    : (['academy', 'lab', 'library'] as const)
  const secondary = ['training', 'progress', 'account'] as const
  const currentLabel =
    current === 'missing'
      ? undefined
      : current === 'exercise'
        ? routeLabels.library
        : routeLabels[current]
  const navLink = (destination: Destination) => (
    <a
      key={destination}
      href={target[destination]}
      onClick={closeMenus}
      aria-current={
        current === destination
          ? 'page'
          : destination === 'library' && current === 'exercise'
            ? 'location'
            : undefined
      }
    >
      {destination === 'account' && profileLabel
        ? profileLabel
        : routeLabels[destination]}
    </a>
  )
  return (
    <header
      data-header=""
      ref={header}
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          open &&
          !(event.target as Element).closest(navigationPopup)
        ) {
          setOpen(false)
          mobile.current!.focus()
        }
      }}
    >
      <a
        data-wordmark=""
        href={target.home}
        onClick={closeMenus}
        aria-label={'AlgoLab · ' + t.home}
        aria-current={current === 'home' ? 'page' : undefined}
      >
        <span data-brand-symbol="">
          <Layers aria-hidden="true" />
        </span>
        AlgoLab
      </a>
      <button
        type="button"
        ref={mobile}
        data-mobile-menu=""
        aria-label={
          currentLabel ? t.navigation + ' · ' + currentLabel : t.navigation
        }
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <Menu aria-hidden="true" />
        <span data-mobile-context="">{currentLabel ?? t.navigation}</span>
      </button>
      <div data-header-items={open ? 'open' : 'closed'} id={id}>
        <nav aria-label={t.navigation} data-learner-nav="">
          {primary.map(navLink)}
          {publicNavigation && links?.account && navLink('account')}
          {!publicNavigation && (
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger
                ref={triggerRef}
                data-nav-more=""
                aria-current={
                  secondary.some((destination) => destination === current)
                    ? 'location'
                    : undefined
                }
              >
                {t.more}
                <ChevronDown aria-hidden="true" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal container={container}>
                <DropdownMenu.Content
                  data-menu-content=""
                  align="start"
                  aria-label={t.more}
                  loop
                >
                  {secondary.map((destination) => (
                    <DropdownMenu.Item key={destination} asChild>
                      {navLink(destination)}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
        </nav>
        <div data-shell-tools="">
          <div role="group" aria-label={t.language} data-languages="">
            {(['pl', 'en'] as const).map((language) => (
              <Button
                key={language}
                variant="ghost"
                label={language.toUpperCase()}
                lang={language}
                pressed={locale === language}
                aria-disabled={languagePending}
                onClick={(event) =>
                  onLanguageChange(language, event.isTrusted === true)
                }
              />
            ))}
          </div>
          {appearanceControl}
        </div>
      </div>
    </header>
  )
}
