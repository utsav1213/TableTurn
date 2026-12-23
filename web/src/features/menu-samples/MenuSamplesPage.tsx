import { useState, type FormEvent } from 'react'
import { fetchSampleItems, type SampleItem } from './api'
import './menu-samples.css'

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`

export default function MenuSamplesPage() {
  const [token, setToken] = useState('')
  const [items, setItems] = useState<SampleItem[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const loaded = await fetchSampleItems(token.trim())
      setItems(loaded)
      setOpenId(loaded[0]?.id ?? null)
    } catch (problem) {
      setItems(null)
      setError(problem instanceof Error ? problem.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const open = items?.find((item) => item.id === openId)

  return (
    <main className="samples">
      <h1>Sample menu items</h1>

      {!items && (
        <form onSubmit={load}>
          <label htmlFor="token">Admin token</label>
          <p className="hint">
            The login page is not built yet. In the api folder, run <code>npm run dev:token -- admin</code> and paste
            the result here.
          </p>
          <div className="token-row">
            <input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} required />
            <button type="submit" disabled={loading}>{loading ? 'Loading…' : 'Open menu'}</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      {items?.length === 0 && <p>No sample items are loaded. In the api folder, run <code>npm run seed:menu</code>.</p>}

      {items && items.length > 0 && (
        <nav aria-label="Sample items">
          {items.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === openId} onClick={() => setOpenId(item.id)}>
              {item.name}
              <small>{item.brand.name}, {item.sku}</small>
            </button>
          ))}
        </nav>
      )}
      {open && <ItemDetails item={open} />}
    </main>
  )
}

function ItemDetails({ item }: { item: SampleItem }) {
  const wrong = item.checks.filter((check) => !check.matches).length
  return (
    <article>
      <h2>{item.name}</h2>
      <p>
        {item.isVeg ? 'Veg' : 'Non-veg'}, {item.isLive ? 'on sale' : 'off sale'}. Cooked at{' '}
        <strong>{item.stations.join(', ')}</strong>.
      </p>

      <h3>Price at each outlet</h3>
      <table>
        <thead><tr><th>Outlet</th><th>Price</th><th>Where it comes from</th></tr></thead>
        <tbody>
          {item.outletPrices.map((outlet) => (
            <tr key={outlet.outletId}>
              <td>{outlet.outletName}</td>
              <td>{rupees(outlet.price)}</td>
              <td>{outlet.isOwnPrice ? 'Set for this outlet' : 'The one website price in the file'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Time slot, choices and portions</h3>
      <p className="hint">The client&rsquo;s file does not have these. They are our defaults until the client tells us.</p>
      <dl>
        <div><dt>Time slot</dt><dd>{item.teamDefaults.timeSlot}</dd></div>
        <div><dt>Choices</dt><dd>{item.teamDefaults.choices}</dd></div>
        <div><dt>Portions</dt><dd>{item.teamDefaults.portion}</dd></div>
      </dl>

      <h3>Compared with row {item.fileRowNumber} of the client&rsquo;s file</h3>
      <p className={wrong ? 'error' : 'ok'}>
        {wrong ? `${wrong} of ${item.checks.length} columns do not match.` : `All ${item.checks.length} columns match.`}
      </p>
      <table>
        <thead><tr><th>Column</th><th>In the file</th><th>In our app</th><th>Match</th></tr></thead>
        <tbody>
          {item.checks.map((check) => (
            <tr key={check.column} className={check.matches ? undefined : 'mismatch'}>
              <td><code>{check.column}</code></td>
              <td>{check.file}</td>
              <td>{check.saved}</td>
              <td>{check.matches ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {item.questions.length > 0 && (
        <>
          <h3>Questions for the client</h3>
          <ul>{item.questions.map((question) => <li key={question}>{question}</li>)}</ul>
        </>
      )}
    </article>
  )
}
