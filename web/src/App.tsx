import { useEffect, useState } from 'react'
import { addDish, getOrderSelection, removeDish } from './features/ordering/cart'
import type { Cart } from './features/ordering/cart'
import { demoMenu, outletMenuUrl, parseOutletMenu } from './features/ordering/menu'
import type { MenuItem } from './features/ordering/menu'
import './App.css'

const outlet = import.meta.env.VITE_PILOT_OUTLET_ID ?? ''
const brandCode = import.meta.env.VITE_PILOT_BRAND_CODE ?? 'BO'
const base = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
type Status = 'loading' | 'ready' | 'error' | 'unconfigured'

function App() {
  const [demo, setDemo] = useState(false)
  const [items, setItems] = useState<MenuItem[]>([])
  const [status, setStatus] = useState<Status>(outlet ? 'loading' : 'unconfigured')
  const [retry, setRetry] = useState(0)
  const [cart, setCart] = useState<Cart>([])
  const [review, setReview] = useState(false)
  useEffect(() => {
    if (demo || !outlet) return
    const controller = new AbortController()
    fetch(outletMenuUrl(base, outlet), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Menu request failed')
        return parseOutletMenu(await response.json(), brandCode)
      })
      .then(menu => { if (!controller.signal.aborted) { setItems(menu); setStatus('ready') } })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [demo, retry])

  const menu = demo ? demoMenu : items
  const availableCart = cart.filter(line => menu.some(item => item.id === line.dishId))
  const total = availableCart.reduce((sum, line) => sum + (menu.find(item => item.id === line.dishId)?.price ?? 0) * line.quantity, 0)
  const count = availableCart.reduce((sum, line) => sum + line.quantity, 0)
  function changeMode(next: boolean) {
    setCart([]); setReview(false); setDemo(next)
    if (!next) setStatus(outlet ? 'loading' : 'unconfigured')
  }
  function changeQuantity(id: string, increment: boolean) {
    setReview(false)
    setCart(previous => increment ? addDish(previous, id) : removeDish(previous, id))
  }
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
              <h3>{item.name}</h3><p className="price">{money.format(item.price)}</p>
              <div className="actions">{quantity ? <><button className="secondary" aria-label={'Remove one ' + item.name} onClick={() => changeQuantity(item.id, false)}>−</button><span>{quantity}</span><button aria-label={'Add one ' + item.name} onClick={() => changeQuantity(item.id, true)}>+</button></> : <button onClick={() => changeQuantity(item.id, true)}>Add to cart</button>}</div>
            </article>
          })}</div> : <p>No available items for the pilot brand.</p>)}
        </section>
        <aside className="cart" aria-labelledby="cart-heading">
          <h2 id="cart-heading">Your cart <span>({count})</span></h2>
          {!count ? <p>Your cart is empty.</p> : <ul>{availableCart.map(line => <li key={line.dishId}><span>{line.quantity} × {menu.find(item => item.id === line.dishId)?.name}</span><button className="link" aria-label={'Remove one ' + menu.find(item => item.id === line.dishId)?.name} onClick={() => changeQuantity(line.dishId, false)}>Remove</button></li>)}</ul>}
          <div className="total"><span>Estimated subtotal</span><strong>{money.format(total)}</strong></div>
          <button className="review" disabled={!count || (!demo && status !== 'ready')} onClick={() => setReview(true)}>Review selection</button>
          <p className="disclaimer">Online submission is not enabled until the order API is confirmed.</p>
          {review && count > 0 && <section className="selection" aria-live="polite"><h3>Local selection preview</h3><p>No order has been placed.</p><pre>{JSON.stringify(getOrderSelection(availableCart), null, 2)}</pre></section>}
        </aside>
      </div>
    </main>
  )
}
export default App
