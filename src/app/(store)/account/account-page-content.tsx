'use client'

import { useState } from 'react'
import { Card } from '@/shared/ui/components/card'
import { SectionTitle } from '@/shared/ui/components/section-title'
import { AccountManagementForm } from '@/features/account/account-management-form'
import { type StoredUser } from '@/lib/users'

interface AccountPageContentProps {
    initialUser: StoredUser
}

export function AccountPageContent({ initialUser }: AccountPageContentProps) {
    const [user, setUser] = useState(initialUser)

    return (
        <div className="space-y-8 mt-8">
            <Card className="p-6 sm:p-8">
                <SectionTitle
                    eyebrow="Conta"
                    title="Gerenciar dados da conta"
                    description="Atualize suas informações pessoais e mantenha seus endereços de entrega sempre prontos para as próximas compras."
                />

                <div className="mt-6">
                    <AccountManagementForm initialUser={user} />
                </div>
            </Card>
        </div>
    )
}
