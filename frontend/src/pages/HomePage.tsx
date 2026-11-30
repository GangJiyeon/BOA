import { SESSION_EXPIRED_EVENT } from '../api/client'
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { getHealth, type Health } from '../api/health'
import { getActor, getQuota, type Actor, type Quota } from '../api/account'
import type { SkinAnalysis } from '../api/skin'
import type { CosmeticSessionResult, HairSessionResult, StudioMakeupResult } from '../types/sessionResults'
import { showDevTools } from '../utils/uiFeatures'
import CosmeticPreview from '../components/CosmeticPreview'
import AccountPage from './AccountPage'
import HairPage from './HairPage'
import ResultsPage from './ResultsPage'
import KioskPage from './KioskPage'
import StudioPage from './StudioPage'
import MakeupPage from './MakeupPage'
import LandingPage from './LandingPage'
import Icon, { type IconName } from '../components/Icon'
import pinkBow from '../themes/pink-house-bow.svg'
import '../themes/etude3-refined.css'

const pages = [
  { id: 'home', label: '홈', icon: 'home' },
  { id: 'start', icon: 'user', label: '시작 · 계정' }, { id: 'skin', icon: 'skin', label: '피부 · 화장품' },
  { id: 'hair', icon: 'hair', label: '얼굴형 · 헤어' }, { id: 'results', icon: 'results', label: '이번 분석 결과' },
  { id: 'kiosk', icon: 'kiosk', label: '키오스크' }, { id: 'studio', icon: 'sparkles', label: 'AI Studio' },
  { id: 'makeup', icon: 'sparkles', label: '메이크업' },
] as const
type Page = typeof pages[number]['id']
function route() {
  const [path, query] = window.location.hash.slice(1).split('?')
  const page = path?.replace(/^\//, '')
  return { page: (pages.some(item => item.id === page) ? page : 'home') as Page, token: new URLSearchParams(query).get('token') ?? '' }
}
const sidebarPages = pages.filter(page => page.id !== 'start' && page.id !== 'kiosk')
const actorNames = { anonymous: '비로그인', guest: '비회원', member: '회원', kiosk: '키오스크' }
export default function HomePage() {
  const [current, setCurrent] = useState(route)
  const [visited, setVisited] = useState(() => ({ skin: route().page === 'skin', hair: route().page === 'hair', studio: route().page === 'studio' }))
  const [sessionVersion, setSessionVersion] = useState(0)
  const [health, setHealth] = useState<Health | null>(null)
  const [healthError, setHealthError] = useState('')
  const [actor, setActor] = useState<Actor | null>(null)
  const [actorError, setActorError] = useState('')
  const [quota, setQuota] = useState<Quota | null>(null)
  const [quotaError, setQuotaError] = useState('')
  const [latestSkin, setLatestSkin] = useState<SkinAnalysis | null>(null)
  const [latestHair, setLatestHair] = useState<HairSessionResult | null>(null)
  const [latestCosmetics, setLatestCosmetics] = useState<CosmeticSessionResult | null>(null)
  const [studioMakeup, setStudioMakeup] = useState<StudioMakeupResult | null>(null)
  const [sessionPhoto, setSessionPhoto] = useState<File | null>(null)
  const studioExport = useRef<(() => boolean) | null>(null)
  const healthRequest = useRef<AbortController | null>(null)
  const actorRequest = useRef<AbortController | null>(null)
  const quotaRequest = useRef<AbortController | null>(null)
  const refreshQuota = useCallback(async () => {
    quotaRequest.current?.abort()
    const controller = new AbortController(); quotaRequest.current = controller
    try { const value = await getQuota(controller.signal); if (!controller.signal.aborted) { setQuota(value); setQuotaError('') } }
    catch (err) { if (!controller.signal.aborted) { setQuota(null); setQuotaError(err instanceof Error ? err.message : '횟수 조회 실패') } }
  }, [])
  const refreshActor = useCallback(async () => {
    actorRequest.current?.abort()
    const controller = new AbortController(); actorRequest.current = controller
    try {
      const value = await getActor(controller.signal)
      if (!controller.signal.aborted) { setActor(value); setActorError(''); await refreshQuota() }
    } catch (err) { if (!controller.signal.aborted) { setActor(null); setQuota(null); setActorError(err instanceof Error ? err.message : '세션 조회 실패') } }
  }, [refreshQuota])
  useEffect(() => {
    const update = () => {
      const next = route()
      setCurrent(next)
      if (next.page === 'skin' || next.page === 'hair' || next.page === 'studio') setVisited(value => ({ ...value, [next.page]: true }))
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    document.getElementById('page-content')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (window.matchMedia('(max-width: 850px)').matches) {
      document.querySelector('.app-nav [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [current.page])
  const refreshHealth = useCallback(async () => {
    healthRequest.current?.abort()
    const controller = new AbortController(); healthRequest.current = controller
    try { const value = await getHealth(controller.signal); if (!controller.signal.aborted) { setHealth(value); setHealthError('') } }
    catch (err) { if (!controller.signal.aborted) { setHealth(null); setHealthError(err instanceof Error ? err.message : '연결 확인 실패') } }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    healthRequest.current = controller
    getHealth(controller.signal).then(value => { if (!controller.signal.aborted) { setHealth(value); setHealthError('') } }).catch((err: Error) => { if (!controller.signal.aborted) setHealthError(err.message) })
    const initialActor = new AbortController()
    actorRequest.current = initialActor
    getActor(initialActor.signal).then(value => {
      if (!initialActor.signal.aborted) { setActor(value); setActorError(''); void refreshQuota() }
    }).catch((err: Error) => { if (!initialActor.signal.aborted) setActorError(err.message) })
    return () => { controller.abort(); healthRequest.current?.abort(); actorRequest.current?.abort(); quotaRequest.current?.abort() }
  }, [refreshQuota])
  const handleSkinAnalysis = useCallback((value: SkinAnalysis) => {
    setLatestSkin(value); setLatestCosmetics(null); void refreshQuota()
  }, [refreshQuota])
  const handleCosmeticResult = useCallback((value: CosmeticSessionResult) => {
    setLatestCosmetics(value); setLatestSkin(value.analysis)
  }, [])
  function clearSession() {
    setLatestSkin(null); setLatestHair(null); setLatestCosmetics(null); setStudioMakeup(null); setSessionPhoto(null)
    setSessionVersion(value => value + 1)
  }
  useEffect(() => {
    const expired = () => {
      actorRequest.current?.abort()
      quotaRequest.current?.abort()
      setActor(null); setQuota(null); setQuotaError('')
      clearSession()
      window.location.hash = '/start'
      void refreshActor().then(() => setActorError('로그인이 만료되었습니다. 다시 로그인해 주세요.'))
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, expired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expired)
  }, [refreshActor])
  const startAnalysis = () => { window.location.hash = '/skin' }
  // 새 사진은 세션 사진으로, 삭제는 그 화면 사진이 세션 사진일 때만 세션에서도 지움
  const updateSessionPhoto = useCallback((next: File | null, prev: File | null) => {
    setSessionPhoto(current => next ?? (current === prev ? null : current))
  }, [])
  const photoProps = { sessionPhoto, onPhoto: updateSessionPhoto }
  function openStudioMakeup(result: StudioMakeupResult) {
    setStudioMakeup(result)
    window.location.hash = '/makeup'
  }
  function handleSidebarClick(event: MouseEvent<HTMLElement>) {
    if (current.page !== 'studio' || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (!(event.target instanceof window.Element) || !event.target.closest('a[href="#/makeup"]')) return
    if (studioExport.current?.()) event.preventDefault()
  }
  const isHome = current.page === 'home'
  return <div className="app-shell">
    <a className="skip-link" href="#page-content" onClick={event => { event.preventDefault(); document.getElementById('page-content')?.focus() }}>본문으로 이동</a>
    <aside className="tablet-sidebar" onClick={handleSidebarClick}>
      <a href="#/home" className="tablet-brand" aria-label="BOA 홈">
        <img className="etude3-mark" src={pinkBow} alt="" width="34" height="22" />
        BOA
      </a>
      <nav className="app-nav" aria-label="주요 메뉴">{sidebarPages.map(page => <a key={page.id} href={`#/${page.id}`} aria-current={current.page === page.id ? 'page' : undefined}><Icon name={page.icon as IconName} size={23} /><span>{page.label}</span></a>)}</nav>
    </aside>
    <div className="workspace">
      <header className={`tablet-topbar${isHome ? ' etude3-home-topbar' : ''}`}>
        {!isHome && <span>{pages.find(page => page.id === current.page)?.label}</span>}
        <div>
          <span className={`connection-badge ${health?.db ? 'connected' : ''}`}><i />{health?.db ? '연결됨' : '연결 확인 필요'}</span>
          <a href="#/start" className="account-link" aria-label="계정 화면 열기"><Icon name="user" size={20} />{actor ? actorNames[actor.kind] : '계정'}</a>
        </div>
      </header>
    <main id="page-content" tabIndex={-1}>
    {(healthError || actorError) && <div role="alert" className="error-box">{healthError && `서비스 연결 실패: ${healthError}`}{actorError && ` 세션 확인 실패: ${actorError}`} <button onClick={() => { void refreshHealth(); void refreshActor() }}>연결 다시 확인</button></div>}
    <div className="page-content">
      {current.page === 'home' && <LandingPage skin={latestSkin} hair={latestHair?.result ?? null} cosmetics={latestCosmetics} />}
      {visited.skin && <div hidden={current.page !== 'skin'} key={`skin:${sessionVersion}`}><CosmeticPreview active={current.page === 'skin'} onAnalysis={handleSkinAnalysis} onRecommendation={handleCosmeticResult} /></div>}
      {visited.hair && <div hidden={current.page !== 'hair'} key={`hair:${sessionVersion}`}><HairPage onResult={value => { setLatestHair(value); void refreshQuota() }} {...photoProps} /></div>}
      {current.page === 'start' && <AccountPage actor={actor} onActorChange={refreshActor} onSession={clearSession} onLogin={clearSession} onLogout={clearSession} onSignup={clearSession} onStart={startAnalysis} />}
      {current.page === 'results' && <ResultsPage key={current.token} latestSkin={latestSkin} latestHair={latestHair} cosmetics={latestCosmetics} hasSharedToken={Boolean(current.token)} />}
      {current.page === 'kiosk' && <KioskPage actor={actor} onActorChange={refreshActor} onSession={clearSession} onEnd={clearSession} onStart={startAnalysis} />}
      {current.page === 'makeup' && <MakeupPage key={sessionVersion} hair={latestHair} studioResult={studioMakeup} onDiscardStudioResult={() => setStudioMakeup(null)} {...photoProps} />}
      {visited.studio && <div hidden={current.page !== 'studio'} key={`studio:${sessionVersion}`}><StudioPage hair={latestHair} onUsed={() => void refreshQuota()} onMakeup={openStudioMakeup} makeupExport={studioExport} {...photoProps} /></div>}
    </div>
    <footer className="app-footer"><span>BOA · 분석 및 추천</span>{showDevTools && <details><summary>연결 상태 확인</summary><ul className="health-status"><li>API: {health?.status ?? '연결 확인 필요'}</li><li>DB: {health?.db ? '연결됨' : '연결 확인 필요'}</li>{quota && <li>횟수 조회 · 피부 {quota.skin.remaining ?? '제한 없음'} / 헤어 {quota.hair.remaining ?? '제한 없음'} / AI 스튜디오 {quota.studio?.remaining ?? '제한 없음'}</li>}</ul>{quotaError && <p>{quotaError}</p>}<button className="secondary" onClick={() => { void refreshHealth(); void refreshActor() }}>상태 다시 확인</button></details>}</footer>
    </main></div>
  </div>
}
