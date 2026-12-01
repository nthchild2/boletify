import React from 'react';
import { Heading, Section, Text } from '@react-email/components';
import { EmailLayout, PrimaryButton, colors, fonts } from './layout';

export type VerifyEmailEmailProps = {
  appUrl: string;
  verifyUrl: string;
  email: string;
  expiresInHours: number;
};

export function VerifyEmailEmail({ appUrl, verifyUrl, email, expiresInHours }: VerifyEmailEmailProps) {
  return (
    <EmailLayout appUrl={appUrl} preview="Confirma tu correo para ver tus boletos en Boletify">
      <Heading
        as="h1"
        style={{
          fontFamily: fonts.display,
          fontSize: '32px',
          lineHeight: '34px',
          fontWeight: 900,
          letterSpacing: '-0.03em',
          color: colors.bone,
          margin: '0 0 12px',
        }}
      >
        Confirma tu correo.
      </Heading>
      <Text style={{ fontFamily: fonts.body, fontSize: '16px', lineHeight: '24px', color: colors.muted, margin: '0 0 24px' }}>
        Confirma que {email} es tuyo para ver en tu cuenta de Boletify los boletos comprados con este correo. El
        enlace sirve una sola vez y caduca en {expiresInHours} horas.
      </Text>
      <Section>
        <PrimaryButton href={verifyUrl}>Confirmar mi correo →</PrimaryButton>
      </Section>
      <Text style={{ fontFamily: fonts.body, fontSize: '13px', lineHeight: '20px', color: colors.muted, margin: '24px 0 0' }}>
        Si no creaste una cuenta en Boletify, ignora este correo y no abras el enlace: así nadie podrá ver tus
        boletos.
      </Text>
    </EmailLayout>
  );
}
