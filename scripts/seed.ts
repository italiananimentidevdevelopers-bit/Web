import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const password = await bcrypt.hash('123456', 10)

  const admin = await prisma.user.upsert({
    where: { email: 'admin@italianementi.com' },
    update: {},
    create: {
      email: 'admin@italianementi.com',
      name: 'Administrador',
      password,
      role: 'ADMIN',
    },
  })

  const profesor = await prisma.user.upsert({
    where: { email: 'profe@italianementi.com' },
    update: {},
    create: {
      email: 'profe@italianementi.com',
      name: 'Profesor de Prueba',
      password,
      role: 'PROFESOR',
    },
  })

  const alumno = await prisma.user.upsert({
    where: { email: 'alumno@italianementi.com' },
    update: {},
    create: {
      email: 'alumno@italianementi.com',
      name: 'Alumno de Prueba',
      password,
      role: 'ALUMNO',
    },
  })

  console.log({ admin, profesor, alumno })
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
