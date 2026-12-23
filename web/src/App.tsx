import { useEffect, useRef, useState } from 'react'
import { addDish, removeDish } from './features/ordering/cart'
import type { Cart } from './features/ordering/cart'
import { demoMenu, outletMenuUrl, parseOutletMenu } from './features/ordering/menu'
import type { MenuItem } from './features/ordering/menu'
import { formatPrice, formatTime, OrderError, placeOrder, refreshOrder } from './features/ordering/orders'
import type { Receipt } from './features/ordering/orders'
import './App.css'

const outlet = import.meta.env.VITE_PILOT_OUTLET_ID ?? ''
const brandCode = import.meta.env.VITE_PILOT_BRAND_CODE ?? 'BO'
const base = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

type Status = 'loading' | 'ready' | 'error' | 'unconfigured'

function App() {
  const [demo, setDemo] = useState(false)
  const [items, setItems] = useState<MenuItem[]>([])
  const [status, setStatus] = useState<Status>(outlet ? 'loading' : 'unconfigured')
  const [retry, setRetry] = useState(0)
  const [cart, setCart] = useState<Cart>([])
  const [review, setReview] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const pending = useRef(false)
  useEffect(() => {
    if (demo || !outlet) return
    const controller = new AbortController()
    fetch(outletMenuUrl(base, outlet, brandCode), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Menu request failed')
        return parseOutletMenu(await response.json(), brandCode)
      })
      .then(menu => { if (!controller.signal.aborted) { setItems(menu); setStatus('ready') } })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [demo, retry])

  const menu = demo ? demoMenu : status === 'ready' ? items : []
  const availableCart = cart.filter(line => menu.some(item => item.id === line.dishId))
  const total = availableCart.reduce((sum, line) => sum + (menu.find(item => item.id === line.dishId)?.price ?? 0) * line.quantity, 0)
  const count = availableCart.reduce((sum, line) => sum + line.quantity, 0)
  function changeMode(next: boolean) {
    setCart([]); setReview(false); setDemo(next); setNotice('')
    if (!next) setStatus(outlet ? 'loading' : 'unconfigured')
  }
  function changeQuantity(id: string, increment: boolean) {
    if (pending.current || uncertain) return
    setReview(false)
    setNotice('')
    setCart(previous => increment ? addDish(previous, id) : removeDish(previous, id))
  }
  async function submit() {
    if (pending.current || demo || !review || !count || status !== 'ready' || receipt || uncertain) return
    pending.current = true
    setBusy(true)
    setNotice('')
    try {
      const order = await placeOrder(base, outlet, menu, availableCart)
      setReceipt(order)
      setCart([])
      setReview(false)
    } catch (error) {
      if (error instanceof OrderError) {
        setNotice(error.message)
        setReview(false)
        if (error.code === 'DISH_NOT_AVAILABLE') {
          setStatus('loading')
          setRetry(n => n + 1)
        }
      } else {
        setUncertain(true)
        setNotice('We could not confirm whether the order was placed. Check with the kitchen before ordering again.')
      }
    } finally {
      setBusy(false)
      pending.current = false
    }
  }

  async function checkStatus() {
    if (!receipt || pending.current) return
    pending.current = true
    setBusy(true)
    setNotice('')
    try {
      setReceipt(await refreshOrder(base, receipt))
    } catch (error) {
      setNotice(error instanceof OrderError ? error.message : 'Unable to refresh. Please try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  if (receipt) return (
    <main className="page">
      <header className="header"><div className="wordmark">table<span>turn</span></div><span>HSR · Bowlful</span></header>
      <section className="intro">
        <p className="eyebrow">Website order</p>
        <h1>Order #{receipt.orderNumber}</h1>
      </section>
      <section className="cart" aria-live="polite">
        <h2>{receipt.status.replaceAll('_', ' ')}</h2>
        <div className="total"><span>Order total</span><strong>{formatPrice(receipt.total)}</strong></div>
        {receipt.status !== 'CANCELLED' && receipt.status !== 'HANDED_OVER' && <>
          <p>Promised by {formatTime(receipt.promisedAt)} IST</p>
          <p>Handover code <strong>{receipt.handoverCode}</strong></p>
          <p className="disclaimer">Keep this tab open to check your order.</p>
          <button disabled={busy} onClick={checkStatus}>{busy ? 'Checking…' : 'Refresh status'}</button>
        </>}
        {notice && <p role="alert">{notice}</p>}
        <button className="secondary" onClick={() => {
          setReceipt(null); setNotice(''); setStatus('loading'); setRetry(n => n + 1)
        }} disabled={busy}>Close receipt and return to menu</button>
      </section>
    </main>
  )

  return (
    <main className="page">
      <header className="header"><div className="wordmark">table<span>turn</span></div><span className="location">HSR · Bowlful pilot</span></header>
      {demo && <p className="notice" role="status">Demo mode — sample items and prices only. No real orders.</p>}
      <section className="intro"><p className="eyebrow">Website ordering</p><h1>Choose your bowl.</h1><p>Explore the menu and review your selection.</p></section>
      <div className="workspace">
        <section aria-labelledby="menu-heading">
          <div className="section-heading"><h2 id="menu-heading">Menu</h2>{demo && <button className="link" onClick={() => changeMode(false)}>Exit demo</button>}</div>
          {!demo && status === 'loading' && <p role="status">Loading menu…</p>}
          {!demo && status === 'unconfigured' && <div className="empty"><p>The pilot outlet has not been configured.</p><button onClick={() => changeMode(true)}>Try sample menu</button></div>}
          {!demo && status === 'error' && <div className="empty" role="alert"><p>Menu is unavailable. Please try again.</p><button onClick={() => {setStatus('loading'); setRetry(n => n + 1)}}>Retry</button> <button className="secondary" onClick={() => changeMode(true)}>Try sample menu</button></div>}
          {(demo || status === 'ready') && (menu.length ? <div className="menu-grid">{menu.map(item => {
            const quantity = availableCart.find(line => line.dishId === item.id)?.quantity ?? 0
            return <article className="dish" key={item.id}>
              <span className={item.isVeg ? 'veg' : 'nonveg'}>{item.isVeg ? 'Vegetarian' : 'Non-vegetarian'}</span>
              <h3>{item.name}</h3><p className="price">{formatPrice(item.price)}</p>
              <div className="actions">{quantity ? <><button disabled={busy || uncertain} className="secondary" aria-label={'Remove one ' + item.name} onClick={() => changeQuantity(item.id, false)}>−</button><span>{quantity}</span><button disabled={busy || uncertain || quantity >= 100} aria-label={'Add one ' + item.name} onClick={() => changeQuantity(item.id, true)}>+</button></> : <button disabled={busy || uncertain || availableCart.length >= 50} onClick={() => changeQuantity(item.id, true)}>Add to cart</button>}</div>
            </article>
          })}</div> : <p>Nothing available right now.</p>)}
        </section>
        <aside className="cart" aria-labelledby="cart-heading">
          <h2 id="cart-heading">Your cart <span>({count})</span></h2>
          {!count ? <p>Your cart is empty.</p> : <ul>{availableCart.map(line => <li key={line.dishId}><span>{line.quantity} × {menu.find(item => item.id === line.dishId)?.name}</span><button disabled={busy || uncertain} className="link" aria-label={'Remove one ' + menu.find(item => item.id === line.dishId)?.name} onClick={() => changeQuantity(line.dishId, false)}>Remove one</button></li>)}</ul>}
          <div className="total"><span>Estimated subtotal</span><strong>{formatPrice(total)}</strong></div>
          {notice && <p className="notice" role="alert">{notice}</p>}
          {!review && <button className="review" disabled={!count || busy || uncertain}
            onClick={() => { setReview(true); setNotice('') }}>Review selection</button>}
          {review && count > 0 && <section className="selection" aria-live="polite">
            <h3>Review your order</h3>
            <p>HSR Layout · Bowlful · {count} {count === 1 ? 'item' : 'items'}</p>
            {demo ? <p>Sample only. No order will be sent.</p> : <>
              <p>The kitchen confirms the final total and ready time.</p>
              <button disabled={busy || uncertain} onClick={submit}>
                {busy ? 'Placing order…' : 'Place order'}
              </button>
            </>}
            <button className="link" disabled={busy || uncertain} onClick={() => setReview(false)}>Edit cart</button>
          </section>}
        </aside>
      </div>
    </main>
  )
}
export default App
