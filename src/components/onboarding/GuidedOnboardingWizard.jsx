import React, { useState } from 'react';
import {confirmedCommercialOffer,commercialOfferCopy} from '@/config/commercialOfferPresentation';
import {useI18n} from '@/i18n';
import {Button} from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import OnboardingStepper from './OnboardingStepper';
import StepWelcome from './StepWelcome';
import StepBusinessDetails from './StepBusinessDetails';
import StepInviteTeam from './StepInviteTeam';
import StepFirstRecepcion from './StepFirstRecepcion';
import { ONBOARDING_STEPS, saveProgress, clearProgress, optionalProgressStorage } from './onboardingProgress';

const STEP_ORDER = ONBOARDING_STEPS;

export default function GuidedOnboardingWizard({ organization, entitlement=null, effectiveOrgId, primaryBranchId, wizardKey, initialStep = 'welcome' }) {
  const [step, setStep] = useState(STEP_ORDER.includes(initialStep) ? initialStep : 'welcome');

  const {locale}=useI18n();const c=commercialOfferCopy[locale]||commercialOfferCopy.es;const plan=confirmedCommercialOffer(entitlement);
  const currentIndex = STEP_ORDER.indexOf(step);
  const goNext = () => {
    const next = STEP_ORDER[currentIndex + 1];
    if (next) { saveProgress(optionalProgressStorage(), wizardKey, next); setStep(next); }
  };
  const goSkip = () => goNext();

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl space-y-6">
        {plan&&<div className="rounded-xl border bg-white px-5 py-3 text-sm"><strong>{c.plan}: {plan.name}</strong><p className="text-xs text-slate-600">{c.pending} · {c.notActive}</p></div>}
        <OnboardingStepper currentStep={step} />
        <Card className="border-0 shadow-2xl">
          <CardContent className="p-6 sm:p-8">
            {step === 'welcome' && (
              <StepWelcome
                organizationName={organization?.name}
                onContinue={goNext}
              />
            )}
            {step === 'business' && (
              <StepBusinessDetails
                effectiveOrgId={effectiveOrgId}
                onSkip={goSkip}
                onContinue={goNext}
              />
            )}
            {step==='team'&&plan?.id==='free'&&<div className="space-y-4"><p className="text-sm text-slate-700">{c.skipTeam}</p><Button className="w-full" onClick={goNext}>{c.continue}</Button></div>}
            {step === 'team' && plan?.id!=='free' && (
              <StepInviteTeam
                effectiveOrgId={effectiveOrgId}
                primaryBranchId={primaryBranchId}
                onSkip={goSkip}
                onContinue={goNext}
              />
            )}
            {step === 'first_ot' && <StepFirstRecepcion onFinish={() => clearProgress(optionalProgressStorage(), wizardKey)} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}