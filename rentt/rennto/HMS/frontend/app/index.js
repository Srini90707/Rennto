import { BookingProvider } from "@/src/context/BookingContext";
import { TenantProvider } from "@/src/context/TenantContext";
import { LanguageProvider } from "@/src/utils/LanguageContext";
import MainNavigator from "@/src/navigation/MainNavigator";

export default function App() {
  return (
    <LanguageProvider>
      <BookingProvider>
        <TenantProvider>
          <MainNavigator />
        </TenantProvider>
      </BookingProvider>
    </LanguageProvider>
  );
}