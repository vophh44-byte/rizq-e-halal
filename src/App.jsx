import { useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import AdminPanel from './AdminPanel'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function App() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [category, setCategory] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [cart, setCart] = useState({})
  const [notice, setNotice] = useState('')
  const [basketOpen, setBasketOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderBusy, setOrderBusy] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [orderConfirmation, setOrderConfirmation] = useState(null)
  const [shipping, setShipping] = useState({ full_name: '', phone: '', address_line: '', city: 'Bengaluru', postal_code: '' })
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('signin')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [user, setUser] = useState(null)
  const [profileRole, setProfileRole] = useState('customer')
  const [deliverySettings, setDeliverySettings] = useState({ delivery_enabled: false, delivery_fee: 0, minimum_order_amount: 0, delivery_note: 'Delivery availability and charges are confirmed by the store team.' })
  const [ordersOpen, setOrdersOpen] = useState(false)
  const [myOrders, setMyOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let alive = true
    async function loadStore() {
      const [categoryResult, productResult, sessionResult, deliveryResult] = await Promise.all([
        supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
        supabase.from('products').select('id,name,slug,description,price,unit,image_url,stock_quantity,category_id,categories(name)').eq('is_active', true).order('created_at', { ascending: false }),
        supabase.auth.getSession(),
        supabase.from('store_settings').select('delivery_enabled,delivery_fee,minimum_order_amount,delivery_note').eq('id', true).maybeSingle(),
      ])
      if (!alive) return
      if (categoryResult.error) setNotice('Could not load categories: ' + categoryResult.error.message)
      else setCategories(categoryResult.data || [])
      if (productResult.error) setNotice('Could not load products: ' + productResult.error.message)
      else setProducts(productResult.data || [])
      if (deliveryResult.data) setDeliverySettings({ ...deliveryResult.data, delivery_fee: Number(deliveryResult.data.delivery_fee), minimum_order_amount: Number(deliveryResult.data.minimum_order_amount) })
      setUser(sessionResult.data?.session?.user || null)
      setLoading(false)
    }
    loadStore()

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => {
      alive = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!user || !supabase) { setProfileRole('customer'); return }
    supabase.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data }) => { if (active) setProfileRole(data?.role || 'customer') })
    return () => { active = false }
  }, [user])

  const visibleProducts = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase()
    return products.filter((product) => {
      const matchesCategory = category === 'All' || product.category_id === category
      const matchesSearch = !query || [product.name, product.description, product.categories?.name].some((value) => String(value || '').toLocaleLowerCase().includes(query))
      return matchesCategory && matchesSearch
    })
  }, [category, products, searchTerm])
  const cartProducts = products.filter((product) => cart[product.id])
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const total = cartProducts.reduce((sum, product) => sum + Number(product.price) * (cart[product.id] || 0), 0)
  const estimatedGrandTotal = total + (deliverySettings.delivery_enabled ? deliverySettings.delivery_fee : 0)
  const belowMinimum = total < deliverySettings.minimum_order_amount

  function addToCart(product) {
    if (Number(product.stock_quantity) < 1) return
    setCart((current) => ({ ...current, [product.id]: Math.min(Number(product.stock_quantity), (current[product.id] || 0) + 1) }))
    setNotice(product.name + ' added to your basket')
    window.setTimeout(() => setNotice(''), 2200)
  }

  function changeQuantity(id, amount) {
    setCart((current) => {
      const product = products.find((item) => item.id === id)
      const next = { ...current, [id]: Math.min(Number(product?.stock_quantity || 0), Math.max(0, (current[id] || 0) + amount)) }
      if (next[id] === 0) delete next[id]
      return next
    })
  }

  async function handleAuth(event) {
    event.preventDefault()
    if (!supabase) return
    setAuthLoading(true)
    setAuthError('')
    setAuthMessage('')
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        })
        if (error) throw error
        if (data.session && data.user) {
          await supabase.from('profiles').upsert({ id: data.user.id, full_name: fullName || null })
          setAuthMessage('Your account has been created and you are signed in.')
          setAuthOpen(false)
        } else {
          setAuthMessage('Account request received. Please check your email to confirm your address, then sign in.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        setAuthOpen(false)
        setAuthMessage('Welcome back.')
      }
    } catch (error) {
      setAuthError(error.message || 'Something went wrong. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  async function handlePlaceOrder(event) {
    event.preventDefault()
    if (!supabase || !user) {
      setAuthOpen(true)
      return
    }
    if (!cartProducts.length) return
    setOrderBusy(true)
    setOrderError('')
    try {
      const items = cartProducts.map((product) => ({ product_id: product.id, quantity: cart[product.id] }))
      const { data, error } = await supabase.rpc('place_order', {
        p_items: items,
        p_shipping_address: shipping,
      })
      if (error) throw error
      setOrderConfirmation(data)
      setCart({})
      setCheckoutOpen(false)
      const { data: refreshed } = await supabase.from('products')
        .select('id,name,slug,description,price,unit,image_url,stock_quantity,category_id,categories(name)')
        .eq('is_active', true).order('created_at', { ascending: false })
      if (refreshed) setProducts(refreshed)
    } catch (error) {
      setOrderError(error.message || 'We could not place your order. Please try again.')
    } finally {
      setOrderBusy(false)
    }
  }

  async function openMyOrders() {
    setOrdersOpen(true)
    setOrdersLoading(true)
    setOrdersError('')
    const { data, error } = await supabase.from('orders')
      .select('id,order_number,total,status,payment_status,created_at,order_items(product_name,quantity,line_total)')
      .order('created_at', { ascending: false })
    if (error) setOrdersError(error.message)
    else setMyOrders(data || [])
    setOrdersLoading(false)
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setNotice(error.message)
    else setNotice('You have signed out.')
  }

  return (
    <div className="site-shell">
      <div className="topline">Thoughtfully selected halal essentials · Bengaluru, India</div>
      <header className="header wrap">
        <a className="brand" href="#" aria-label="Rizq e Halal home">
          <span className="brand-mark">ر</span>
          <span><strong>Rizq e Halal</strong><small>GOODNESS IN EVERY CHOICE</small></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#shop">Shop</a>
          <a href="#promise">Our promise</a>
          <a href="#contact">Contact</a>
          {profileRole === 'admin' && <a href="#admin">Admin</a>}
        </nav>
        <div className="header-actions">
          {user ? <><button className="account-pill" onClick={openMyOrders}>My orders</button><button className="account-pill" onClick={signOut}>Sign out</button></> : <button className="account-pill" onClick={() => { setAuthMode('signin'); setAuthOpen(true) }}>Sign in</button>}
          <button className="cart-pill" onClick={() => setBasketOpen(true)} aria-label={`Open basket with ${count} items`}>Basket <b>{count}</b></button>
        </div>
      </header>

      <main>
        <section className="hero wrap">
          <div className="hero-copy">
            <span className="eyebrow">A BETTER WAY TO SHOP</span>
            <h1>Good choices.<br /><em>Halal living.</em></h1>
            <p>Discover everyday essentials selected with care, quality and trust at heart.</p>
            <a className="primary-button" href="#shop">Explore the collection <span>↗</span></a>
            <div className="hero-note"><span className="note-icon">✦</span> Made for mindful everyday living</div>
          </div>
          <div className="hero-art" aria-label="Illustration of dates, leaves and a shopping basket">
            <div className="art-circle"></div>
            <div className="art-card art-card-one">☾<span>HALAL<br />& TRUSTED</span></div>
            <div className="art-basket">🧺</div>
            <div className="art-card art-card-two">✦<span>QUALITY<br />FIRST</span></div>
            <div className="art-caption">THE GOODNESS<br />OF SIMPLE THINGS</div>
          </div>
        </section>

        <section className="trust-strip">
          <div className="wrap trust-items">
            <span>✦ Carefully selected</span><span>◈ Quality focused</span><span>♡ Customer first</span><span>⌂ Bengaluru based</span>
          </div>
        </section>

        <section className="shop-section wrap" id="shop">
          <div className="section-heading">
            <div><span className="eyebrow">THE COLLECTION</span><h2>Everyday goodness</h2></div>
            <p>Products and availability will be managed from the store database.</p>
          </div>
          <div className="catalogue-tools">
            <div className="filters" aria-label="Filter products">
              <button className={category === 'All' ? 'filter active' : 'filter'} onClick={() => setCategory('All')}>All</button>
              {categories.map((item) => <button key={item.id} className={category === item.id ? 'filter active' : 'filter'} onClick={() => setCategory(item.id)}>{item.name}</button>)}
            </div>
            <label className="catalog-search"><span>Search products</span><input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search dates, groceries…" aria-label="Search products by name or description" /></label>
          </div>
          {loading ? <p className="catalogue-message">Loading the collection…</p> : !isSupabaseConfigured ? <div className="catalogue-message"><strong>Store connection is not configured yet.</strong><span>We are connecting the secure product catalogue.</span></div> : visibleProducts.length === 0 ? <div className="catalogue-message"><strong>Our first collection is being prepared.</strong><span>New products will appear here as soon as the store team adds them.</span></div> : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-art">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span className="product-symbol">✦</span>}</div>
                  <div className="product-info">
                    <span className="product-category">{product.categories?.name || 'Rizq e Halal'}</span>
                    <h3>{product.name}</h3>
                    <p>{product.description || product.unit}</p>
                    <div className="product-bottom"><strong>{money(product.price)}</strong><button disabled={Number(product.stock_quantity) < 1} onClick={() => addToCart(product)} aria-label={'Add ' + product.name + ' to basket'}>{Number(product.stock_quantity) < 1 ? '—' : '＋'}</button></div>
                    {Number(product.stock_quantity) < 1 && <small className="stock-note">Currently unavailable</small>}
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="demo-note">Only products confirmed by the store team will be listed for sale.</p>
        </section>

        <section className="promise" id="promise">
          <div className="wrap promise-inner">
            <span className="eyebrow">OUR PROMISE</span>
            <h2>Trust is the most important<br />thing we put in your basket.</h2>
            <p>We are building a thoughtful shopping experience centred on clear information, responsible sourcing and helpful service.</p>
          </div>
        </section>

        <section className="contact-section wrap" id="contact">
          <div><span className="eyebrow">LET'S CONNECT</span><h2>We're just a message away.</h2><p>Our verified contact and WhatsApp details will be added before launch.</p></div>
          <button className="outline-button" onClick={() => setNotice('Contact details will be published once the business contact number is confirmed.')}>Contact us <span>↗</span></button>
        </section>
      </main>

      {profileRole === 'admin' && <AdminPanel />}

      <footer className="footer"><div className="wrap footer-inner"><a className="brand footer-brand" href="#"><span className="brand-mark">ر</span><span><strong>Rizq e Halal</strong><small>GOODNESS IN EVERY CHOICE</small></span></a><span>© {new Date().getFullYear()} Rizq e Halal. Built with care.</span></div></footer>

      {count > 0 && <aside className="basket-summary" aria-live="polite"><span>{count} item{count === 1 ? '' : 's'} · <strong>{money(total)}</strong></span><button onClick={() => setBasketOpen(true)}>View basket</button></aside>}

      {ordersOpen && <div className="drawer-backdrop" onClick={() => setOrdersOpen(false)}>
        <section className="basket-drawer orders-drawer" role="dialog" aria-modal="true" aria-labelledby="orders-title" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h2 id="orders-title">My orders</h2></div><button className="drawer-close" onClick={() => setOrdersOpen(false)} aria-label="Close orders">×</button></div>
          {ordersLoading ? <p className="empty-basket">Loading your orders…</p> : ordersError ? <p className="auth-error">{ordersError}</p> : myOrders.length === 0 ? <p className="empty-basket">You have not placed an order yet.</p> : <div className="my-orders-list">
            {myOrders.map(order => <article className="my-order-card" key={order.id}>
              <div className="my-order-top"><strong>{order.order_number}</strong><span className="order-status">{order.status}</span></div>
              <small>{new Date(order.created_at).toLocaleString('en-IN')}</small>
              {(order.order_items || []).map((item,index) => <div className="my-order-item" key={index}><span>{item.product_name} × {item.quantity}</span><strong>{money(item.line_total)}</strong></div>)}
              <div className="my-order-total"><span>Total · {order.payment_status}</span><strong>{money(order.total)}</strong></div>
            </article>)}
          </div>}
        </section>
      </div>}

      {basketOpen && <div className="drawer-backdrop" onClick={() => setBasketOpen(false)}>
        <section className="basket-drawer" role="dialog" aria-modal="true" aria-labelledby="basket-title" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-heading"><div><span className="eyebrow">YOUR SELECTION</span><h2 id="basket-title">Your basket</h2></div><button className="drawer-close" onClick={() => setBasketOpen(false)} aria-label="Close basket">×</button></div>
          {orderConfirmation ? <div className="order-success">
            <span className="success-mark">✓</span>
            <h3>Order received</h3>
            <p>Your order has been saved. The store team can now review it.</p>
            <div className="order-reference"><small>ORDER NUMBER</small><strong>{orderConfirmation.order_number}</strong></div>
            <div className="basket-total"><span>Order total</span><strong>{money(orderConfirmation.total)}</strong></div>
            <p className="checkout-note">Payment is not collected online yet. Your order is pending confirmation.</p>
            <button className="checkout-button" onClick={() => { setOrderConfirmation(null); setBasketOpen(false) }}>Continue shopping</button>
          </div> : checkoutOpen ? <>
            <form className="auth-form checkout-form" onSubmit={handlePlaceOrder}>
              <p className="checkout-note">Delivery details for your order. Online payment is not enabled; this creates a pending order only.</p>
              <label>Full name<input value={shipping.full_name} onChange={(e) => setShipping({...shipping, full_name:e.target.value})} required autoComplete="name" /></label>
              <label>Phone number<input value={shipping.phone} onChange={(e) => setShipping({...shipping, phone:e.target.value})} required inputMode="tel" autoComplete="tel" /></label>
              <label>Delivery address<input value={shipping.address_line} onChange={(e) => setShipping({...shipping, address_line:e.target.value})} required autoComplete="street-address" /></label>
              <label>City<input value={shipping.city} onChange={(e) => setShipping({...shipping, city:e.target.value})} required /></label>
              <label>PIN code<input value={shipping.postal_code} onChange={(e) => setShipping({...shipping, postal_code:e.target.value})} required inputMode="numeric" autoComplete="postal-code" /></label>
              {orderError && <p className="auth-error">{orderError}</p>}
              <div className="basket-total"><span>Items subtotal</span><strong>{money(total)}</strong></div>
              <div className="basket-total"><span>Delivery fee</span><strong>{money(deliverySettings.delivery_fee)}</strong></div>
              <div className="basket-total"><span>Estimated total</span><strong>{money(estimatedGrandTotal)}</strong></div>
              <button className="checkout-button" type="submit" disabled={orderBusy}>{orderBusy ? 'Placing order…' : 'Place order'}</button>
              <button className="back-to-basket" type="button" onClick={() => {setCheckoutOpen(false);setOrderError('')}}>Back to basket</button>
            </form>
          </> : cartProducts.length === 0 ? <p className="empty-basket">Your basket is empty. Explore the collection to add something you love.</p> : <>
            <div className="basket-lines">{cartProducts.map((product) => <div className="basket-line" key={product.id}>
              <span className="basket-line-symbol">✦</span>
              <div className="basket-line-info"><strong>{product.name}</strong><small>{money(product.price)} each</small><div className="quantity-controls"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Remove one ${product.name}`}>−</button><span>{cart[product.id]}</span><button onClick={() => changeQuantity(product.id, 1)} aria-label={`Add one ${product.name}`}>＋</button></div></div>
              <strong className="line-total">{money(Number(product.price) * cart[product.id])}</strong>
            </div>)}</div>
            <div className="basket-total"><span>Estimated subtotal</span><strong>{money(total)}</strong></div>
            <p className="checkout-note">{deliverySettings.delivery_note} Online payment is not collected yet.</p>
            <div className="basket-total"><span>Delivery fee</span><strong>{deliverySettings.delivery_enabled ? money(deliverySettings.delivery_fee) : 'Not available'}</strong></div>
            {deliverySettings.minimum_order_amount > 0 && <p className="checkout-note">Minimum order: {money(deliverySettings.minimum_order_amount)}{belowMinimum ? ' · Add ' + money(deliverySettings.minimum_order_amount - total) + ' more to continue.' : ''}</p>}
            <div className="basket-total"><span>Estimated total</span><strong>{deliverySettings.delivery_enabled ? money(estimatedGrandTotal) : money(total)}</strong></div>
            <button className="checkout-button" disabled={!deliverySettings.delivery_enabled || belowMinimum} onClick={() => { if (!user) { setBasketOpen(false); setAuthOpen(true); setAuthMode('signin') } else { setCheckoutOpen(true); setOrderError('') } }}>{!deliverySettings.delivery_enabled ? 'Ordering currently paused' : belowMinimum ? 'Minimum order not reached' : 'Continue to checkout'}</button>
          </>}
        </section>
      </div>}

      {authOpen && <div className="drawer-backdrop auth-backdrop" onClick={() => setAuthOpen(false)}>
        <section className="basket-drawer auth-drawer" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h2 id="auth-title">{authMode === 'signin' ? 'Welcome back' : 'Create account'}</h2></div><button className="drawer-close" onClick={() => setAuthOpen(false)} aria-label="Close sign in">×</button></div>
          <form className="auth-form" onSubmit={handleAuth}>
            {authMode === 'signup' && <label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required /></label>}
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required /></label>
            {authError && <p className="auth-error">{authError}</p>}
            {authMessage && <p className="auth-message">{authMessage}</p>}
            <button className="checkout-button" type="submit" disabled={authLoading}>{authLoading ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button>
          </form>
          <p className="auth-switch">{authMode === 'signin' ? "New to Rizq e Halal?" : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthError(''); setAuthMessage('') }}>{authMode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
        </section>
      </div>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}