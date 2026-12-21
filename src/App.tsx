import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ThemeProvider } from './components/theme/ThemeProvider'
import { WalletProvider } from './wallet/WalletProvider'
import type { Wallet } from './wallet/Wallet'
import { HomeRoute } from './routes/HomeRoute'
import { NotFoundRoute } from './routes/NotFoundRoute'
import { PayRoute } from './routes/PayRoute'
import { ReceiptRoute } from './routes/ReceiptRoute'
import { RequestRoute } from './routes/RequestRoute'

export default function App({ wallet }: { wallet?: Wallet }) {
  return (
    <ThemeProvider>
      <WalletProvider wallet={wallet}>
        <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomeRoute />} />
            <Route path="pay" element={<PayRoute />} />
            <Route path="request" element={<RequestRoute />} />
            <Route path="r" element={<ReceiptRoute />} />
            <Route path="*" element={<NotFoundRoute />} />
          </Route>
          </Routes>
        </BrowserRouter>
      </WalletProvider>
    </ThemeProvider>
  )
}
