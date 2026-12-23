import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import DonationAmountSelector from "../components/donation/DonationAmountSelector";
import DonationForm from "../components/donation/DonationForm";
import PaymentMethod from "../components/donation/PaymentMethod";
import { useDonationFlow } from "../hooks/useDonationFlow";
import { DONATION_IMPACT_EXAMPLES } from "../utils/constants";
import { formatCurrency } from "../utils/payment";
import { ShieldCheck, HeartHandshake, CalendarCheck } from "lucide-react";
import { Link } from "react-router-dom";

export default function Donate() {
  const flow = useDonationFlow();

  return (
    <>
      <SEO
        title="Donate"
        description="Make a secure donation to RADS Foundation via Razorpay to support food relief, education, healthcare, women empowerment and rural development programs."
        path="/donate"
      />
      <PageHero
        breadcrumb="Home / Donate"
        eyebrow="Make a Difference"
        title="Donate to RADS Foundation"
        description="Your contribution directly funds food relief, education, healthcare and rural development programs for families who need it most."
      />

      <section className="py-16 sm:py-20 lg:py-24">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <div className="flex flex-col gap-7 rounded-3xl border border-navy-100 bg-white p-6 shadow-soft sm:p-8">
              <DonationAmountSelector
                selectedPreset={flow.selectedPreset}
                isCustom={flow.isCustom}
                customAmount={flow.customAmount}
                onSelectPreset={flow.selectPreset}
                onSelectCustom={flow.selectCustom}
                error={flow.amountError}
              />
              <DonationForm donor={flow.donor} errors={flow.errors} onChange={flow.updateDonor} />
              <PaymentMethod
                amount={flow.amount}
                status={flow.status}
                isSubmitting={flow.isSubmitting}
                onPayNow={flow.submitPayment}
                reference={flow.reference}
              />
            </div>

            <aside className="flex flex-col gap-6">
              <div className="rounded-3xl bg-navy-900 p-6 text-white sm:p-8">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500">
                  <HeartHandshake size={22} />
                </span>
                <h2 className="mt-5 text-xl font-bold">How Your Donation Helps</h2>
                <div className="mt-5 flex flex-col gap-4">
                  {DONATION_IMPACT_EXAMPLES.map((example) => (
                    <div key={example.amount} className="border-t border-white/10 pt-4 first:border-0 first:pt-0">
                      <p className="text-lg font-extrabold text-orange-400">
                        {formatCurrency(example.amount)}
                      </p>
                      <p className="mt-1 text-sm text-navy-200">{example.description}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-5 text-xs text-navy-400">
                  * Illustrative examples only, not a guarantee of exact fund allocation.
                </p>
              </div>

              <div className="flex gap-3 rounded-2xl border border-navy-100 bg-white p-5">
                <ShieldCheck className="mt-0.5 shrink-0 text-orange-500" size={22} />
                <p className="text-sm leading-relaxed text-navy-500">
                  RADS does not store payment credentials. Razorpay processes
                  your chosen payment method securely; successful payments are
                  verified before an instant receipt slip &amp; PDF are issued.
                </p>
              </div>

              <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5">
                <div className="flex items-start gap-3">
                  <CalendarCheck className="mt-0.5 shrink-0 text-orange-600" size={22} />
                  <div>
                    <p className="text-sm font-bold text-navy-900">Want to meet or send an official letter?</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-600">
                      Book a donation consultation appointment or submit a formal letter/proposal directly to our office.
                    </p>
                    <Link
                      to="/appointments"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800"
                    >
                      Book Appointment / Send Letter →
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
