'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { loadWeb3, getContract } from '@/lib/web3'

interface Medicine {
  id: string
  name: string
  description: string
  RMSid: string
  MANid: string
  DISid: string
  RETid: string
  stage: string
}

export default function Supply() {
  const router = useRouter()
  const [currentAccount, setCurrentAccount] = useState('')
  const [loader, setLoader] = useState(true)
  const [supplyChain, setSupplyChain] = useState<any>(null)
  const [med, setMed] = useState<{ [key: number]: Medicine }>({})
  const [medStage, setMedStage] = useState<string[]>([])
  const [rmsId, setRmsId] = useState('')
  const [manId, setManId] = useState('')
  const [disId, setDisId] = useState('')
  const [retId, setRetId] = useState('')
  const [soldId, setSoldId] = useState('')
  const [userRoles, setUserRoles] = useState<{
    rms?: { id: string; name: string }
    man?: { id: string; name: string }
    dis?: { id: string; name: string }
    ret?: { id: string; name: string }
  }>({})

  // Get available medicines for dropdown
  const getAvailableMedicines = () => {
    return Object.keys(med).map((key) => {
      const index = parseInt(key)
      return {
        id: med[index].id,
        name: med[index].name,
        stage: medStage[index],
      }
    })
  }

  useEffect(() => {
    loadWeb3()
    loadBlockchainData()
  }, [])

  const loadBlockchainData = async () => {
    try {
      setLoader(true)
      const { contract, account } = await getContract()
      setSupplyChain(contract)
      setCurrentAccount(account)

      const medCtr = await contract.methods.medicineCtr().call()
      const medData: { [key: number]: Medicine } = {}
      const medStageData: string[] = []

      for (let i = 0; i < medCtr; i++) {
        medData[i] = await contract.methods.MedicineStock(i + 1).call()
        medStageData[i] = await contract.methods.showStage(i + 1).call()
      }

      setMed(medData)
      setMedStage(medStageData)

      // Check which role the current user is registered as
      await checkUserRole(contract, account)

      setLoader(false)
    } catch (err: any) {
      const errorMessage = err?.message || 'The smart contract is not deployed to the current network'
      console.error('Error loading blockchain data:', err)
      alert(errorMessage)
      setLoader(false)
    }
  }

  const checkUserRole = async (contract: any, account: string) => {
    try {
      const roles: any = {}

      // Check RMS
      const rmsCount = await contract.methods.rmsCtr().call()
      for (let i = 1; i <= rmsCount; i++) {
        const rms = await contract.methods.RMS(i).call()
        if (rms.addr.toLowerCase() === account.toLowerCase()) {
          roles.rms = { id: rms.id, name: rms.name }
        }
      }

      // Check Manufacturer
      const manCount = await contract.methods.manCtr().call()
      for (let i = 1; i <= manCount; i++) {
        const man = await contract.methods.MAN(i).call()
        if (man.addr.toLowerCase() === account.toLowerCase()) {
          roles.man = { id: man.id, name: man.name }
        }
      }

      // Check Distributor
      const disCount = await contract.methods.disCtr().call()
      for (let i = 1; i <= disCount; i++) {
        const dis = await contract.methods.DIS(i).call()
        if (dis.addr.toLowerCase() === account.toLowerCase()) {
          roles.dis = { id: dis.id, name: dis.name }
        }
      }

      // Check Retailer
      const retCount = await contract.methods.retCtr().call()
      for (let i = 1; i <= retCount; i++) {
        const ret = await contract.methods.RET(i).call()
        if (ret.addr.toLowerCase() === account.toLowerCase()) {
          roles.ret = { id: ret.id, name: ret.name }
        }
      }

      setUserRoles(roles)
    } catch (err) {
      console.error('Error checking user role:', err)
      setUserRoles({})
    }
  }

  const handlerChangeRMSId = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setRmsId(event.target.value)
  }

  const handlerChangeManId = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setManId(event.target.value)
  }

  const handlerChangeDisId = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setDisId(event.target.value)
  }

  const handlerChangeRetId = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setRetId(event.target.value)
  }

  const handlerChangeSoldId = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setSoldId(event.target.value)
  }

  // Filter medicines by stage for each step
  const getMedicinesForStage = (stageFilter: string) => {
    return getAvailableMedicines().filter((m) => m.stage.includes(stageFilter))
  }

  const roleLabel = (key: string) =>
    key === 'rms' ? 'Raw Material Supplier' : key === 'man' ? 'Manufacturer' : key === 'dis' ? 'Distributor' : 'Retailer'

  const handlerSubmitRMSsupply = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userRoles.rms) {
      alert('You are not registered as a Raw Material Supplier. Only registered Raw Material Suppliers can perform this action.')
      return
    }
    try {
      const receipt = await supplyChain.methods.RMSsupply(rmsId).send({ from: currentAccount })
      if (receipt) {
        loadBlockchainData()
        setRmsId('')
        alert('Raw materials supplied successfully!')
      }
    } catch (err: any) {
      let errorMessage = 'An error occurred!'
      if (err?.message) {
        errorMessage = err.message
      } else if (err?.error?.message) {
        errorMessage = err.error.message
      }
      
      // Check for common revert reasons
      if (errorMessage.includes('revert') || errorMessage.includes('require')) {
        if (errorMessage.includes('findRMS') || errorMessage.includes('findMAN') || errorMessage.includes('findDIS') || errorMessage.includes('findRET')) {
          errorMessage = 'Your account is not registered for this role. Please register your account first in the Roles page.'
        } else if (errorMessage.includes('stage') || errorMessage.includes('STAGE')) {
          errorMessage = 'Invalid stage transition. Make sure the medicine is in the correct stage for this operation.'
        } else if (errorMessage.includes('medicineID') || errorMessage.includes('_medicineID')) {
          errorMessage = 'Invalid medicine ID. Please check the medicine ID and try again.'
        } else {
          errorMessage = `Transaction failed: ${errorMessage}`
        }
      }
      
      console.error('Transaction error:', err)
      alert(errorMessage)
    }
  }

  const handlerSubmitManufacturing = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userRoles.man) {
      alert('You are not registered as a Manufacturer. Only registered Manufacturers can perform this action.')
      return
    }
    try {
      const receipt = await supplyChain.methods.Manufacturing(manId).send({ from: currentAccount })
      if (receipt) {
        loadBlockchainData()
        setManId('')
        alert('Manufacturing completed successfully!')
      }
    } catch (err: any) {
      let errorMessage = 'An error occurred!'
      if (err?.message) {
        errorMessage = err.message
      } else if (err?.error?.message) {
        errorMessage = err.error.message
      }
      
      // Check for common revert reasons
      if (errorMessage.includes('revert') || errorMessage.includes('require')) {
        if (errorMessage.includes('findRMS') || errorMessage.includes('findMAN') || errorMessage.includes('findDIS') || errorMessage.includes('findRET')) {
          errorMessage = 'Your account is not registered for this role. Please register your account first in the Roles page.'
        } else if (errorMessage.includes('stage') || errorMessage.includes('STAGE')) {
          errorMessage = 'Invalid stage transition. Make sure the medicine is in the correct stage for this operation.'
        } else if (errorMessage.includes('medicineID') || errorMessage.includes('_medicineID')) {
          errorMessage = 'Invalid medicine ID. Please check the medicine ID and try again.'
        } else {
          errorMessage = `Transaction failed: ${errorMessage}`
        }
      }
      
      console.error('Transaction error:', err)
      alert(errorMessage)
    }
  }

  const handlerSubmitDistribute = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userRoles.dis) {
      alert('You are not registered as a Distributor. Only registered Distributors can perform this action.')
      return
    }
    try {
      const receipt = await supplyChain.methods.Distribute(disId).send({ from: currentAccount })
      if (receipt) {
        loadBlockchainData()
        setDisId('')
        alert('Distribution completed successfully!')
      }
    } catch (err: any) {
      let errorMessage = 'An error occurred!'
      if (err?.message) {
        errorMessage = err.message
      } else if (err?.error?.message) {
        errorMessage = err.error.message
      }
      
      // Check for common revert reasons
      if (errorMessage.includes('revert') || errorMessage.includes('require')) {
        if (errorMessage.includes('findRMS') || errorMessage.includes('findMAN') || errorMessage.includes('findDIS') || errorMessage.includes('findRET')) {
          errorMessage = 'Your account is not registered for this role. Please register your account first in the Roles page.'
        } else if (errorMessage.includes('stage') || errorMessage.includes('STAGE')) {
          errorMessage = 'Invalid stage transition. Make sure the medicine is in the correct stage for this operation.'
        } else if (errorMessage.includes('medicineID') || errorMessage.includes('_medicineID')) {
          errorMessage = 'Invalid medicine ID. Please check the medicine ID and try again.'
        } else {
          errorMessage = `Transaction failed: ${errorMessage}`
        }
      }
      
      console.error('Transaction error:', err)
      alert(errorMessage)
    }
  }

  const handlerSubmitRetail = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userRoles.ret) {
      alert('You are not registered as a Retailer. Only registered Retailers can perform this action.')
      return
    }
    try {
      const receipt = await supplyChain.methods.Retail(retId).send({ from: currentAccount })
      if (receipt) {
        loadBlockchainData()
        setRetId('')
        alert('Retail completed successfully!')
      }
    } catch (err: any) {
      let errorMessage = 'An error occurred!'
      if (err?.message) {
        errorMessage = err.message
      } else if (err?.error?.message) {
        errorMessage = err.error.message
      }
      
      // Check for common revert reasons
      if (errorMessage.includes('revert') || errorMessage.includes('require')) {
        if (errorMessage.includes('findRMS') || errorMessage.includes('findMAN') || errorMessage.includes('findDIS') || errorMessage.includes('findRET')) {
          errorMessage = 'Your account is not registered for this role. Please register your account first in the Roles page.'
        } else if (errorMessage.includes('stage') || errorMessage.includes('STAGE')) {
          errorMessage = 'Invalid stage transition. Make sure the medicine is in the correct stage for this operation.'
        } else if (errorMessage.includes('medicineID') || errorMessage.includes('_medicineID')) {
          errorMessage = 'Invalid medicine ID. Please check the medicine ID and try again.'
        } else {
          errorMessage = `Transaction failed: ${errorMessage}`
        }
      }
      
      console.error('Transaction error:', err)
      alert(errorMessage)
    }
  }

  const handlerSubmitSold = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userRoles.ret) {
      alert('You are not registered as a Retailer. Only registered Retailers can perform this action.')
      return
    }
    try {
      const receipt = await supplyChain.methods.sold(soldId).send({ from: currentAccount })
      if (receipt) {
        loadBlockchainData()
        setSoldId('')
        alert('Item marked as sold successfully!')
      }
    } catch (err: any) {
      let errorMessage = 'An error occurred!'
      if (err?.message) {
        errorMessage = err.message
      } else if (err?.error?.message) {
        errorMessage = err.error.message
      }
      
      // Check for common revert reasons
      if (errorMessage.includes('revert') || errorMessage.includes('require')) {
        if (errorMessage.includes('findRMS') || errorMessage.includes('findMAN') || errorMessage.includes('findDIS') || errorMessage.includes('findRET')) {
          errorMessage = 'Your account is not registered for this role. Please register your account first in the Roles page.'
        } else if (errorMessage.includes('stage') || errorMessage.includes('STAGE')) {
          errorMessage = 'Invalid stage transition. Make sure the medicine is in the correct stage for this operation.'
        } else if (errorMessage.includes('medicineID') || errorMessage.includes('_medicineID')) {
          errorMessage = 'Invalid medicine ID. Please check the medicine ID and try again.'
        } else {
          errorMessage = `Transaction failed: ${errorMessage}`
        }
      }
      
      console.error('Transaction error:', err)
      alert(errorMessage)
    }
  }

  const getStageColor = (stage: string) => {
    if (stage.includes('Ordered')) return 'bg-blue-100 text-blue-700 border-blue-300'
    if (stage.includes('Raw Material')) return 'bg-green-100 text-green-700 border-green-300'
    if (stage.includes('Manufacturing')) return 'bg-yellow-100 text-yellow-700 border-yellow-300'
    if (stage.includes('Distribution')) return 'bg-purple-100 text-purple-700 border-purple-300'
    if (stage.includes('Retail')) return 'bg-orange-100 text-orange-700 border-orange-300'
    if (stage.includes('Sold')) return 'bg-gray-100 text-gray-700 border-gray-300'
    return 'bg-gray-100 text-gray-700 border-gray-300'
  }

  if (loader) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-orange-50 to-red-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-orange-600 mx-auto mb-4"></div>
          <h1 className="text-2xl font-bold text-gray-700">Loading...</h1>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-100 p-5">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Supply Chain Flow</h1>
                <p className="text-gray-600 text-sm">Manage the flow of materials through the supply chain</p>
              </div>
            </div>
            <button
              onClick={() => router.push('/')}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              HOME
            </button>
          </div>
          <div className="text-xs text-gray-500 font-mono">
            Account: {currentAccount}
          </div>
        </div>

        {/* Flow Visualization */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center">
            <svg className="w-6 h-6 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            Supply Chain Process Flow
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2 md:gap-4 p-6 bg-gradient-to-r from-blue-50 via-purple-50 to-pink-50 rounded-xl">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                1
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">Order</span>
            </div>
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">RMS</span>
            </div>
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">Manufacture</span>
            </div>
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">Distribute</span>
            </div>
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">Retail</span>
            </div>
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-gray-600 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="text-xs mt-2 text-gray-700 font-semibold text-center">Sold</span>
            </div>
          </div>
        </div>

        {/* Medicines Table */}
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center">
              <svg className="w-6 h-6 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Available Batteries
            </h2>
            <div className="text-sm text-gray-500">
              Total: {Object.keys(med).length} items
            </div>
          </div>
          
          {Object.keys(med).length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
              <p className="text-gray-500 text-lg">No batteries available yet</p>
              <p className="text-gray-400 text-sm mt-2">Add batteries in the Order Materials page</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="bg-gradient-to-r from-orange-50 to-red-50">
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">ID</th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">Name</th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">Description</th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700">Current Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {Object.keys(med).map((key) => {
                    const index = parseInt(key)
                    const stage = medStage[index]
                    return (
                      <tr key={key} className="hover:bg-orange-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg flex items-center justify-center text-white font-bold mr-3">
                              {med[index].id}
                            </div>
                            <span className="font-semibold text-gray-800">{med[index].id}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-medium text-gray-800">{med[index].name}</td>
                        <td className="px-6 py-4 text-gray-600">{med[index].description}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStageColor(stage)}`}>
                            {stage}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* User Role Info */}
        {Object.keys(userRoles).length > 0 && (
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl shadow-lg p-6 mb-6 border-l-4 border-indigo-500">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <svg className="w-8 h-8 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-bold text-indigo-800">Registered roles:</h3>
                  <div className="flex mt-2 space-x-2">
                    {userRoles.rms && <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold">{roleLabel('rms')}</span>}
                    {userRoles.man && <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-semibold">{roleLabel('man')}</span>}
                    {userRoles.dis && <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-semibold">{roleLabel('dis')}</span>}
                    {userRoles.ret && <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm font-semibold">{roleLabel('ret')}</span>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {Object.keys(userRoles).length === 0 && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-2xl shadow-lg p-6 mb-6 border-l-4 border-yellow-500">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-4 flex-1">
                <h3 className="text-lg font-bold text-yellow-800">Not Registered</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  You need to register for a role first. Go to the <strong>Register Roles</strong> page to register as a Raw Material Supplier, Manufacturer, Distributor, or Retailer.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Supply Chain Steps */}
        <div className="space-y-6">
          {/* Step 1: RMS Supply */}
          <div className={`rounded-2xl shadow-xl p-6 border-l-4 ${
            userRoles.rms 
              ? 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-500' 
              : 'bg-gray-100 border-gray-300 opacity-60'
          }`}>
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-blue-500 rounded-xl flex items-center justify-center mr-4 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <div className="flex-1">
                <h5 className="text-xl font-bold text-gray-800">
                  Step 1: Supply Raw Materials
                </h5>
                <p className="text-sm text-gray-600 mt-1">Only a registered Raw Material Supplier can perform this step</p>
                {Object.keys(userRoles).length > 0 && !userRoles.rms && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are registered as {Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. You cannot perform this action.
                  </p>
                )}
                {Object.keys(userRoles).length === 0 && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are not registered. Please register as a Raw Material Supplier first.
                  </p>
                )}
              </div>
              <div className="px-3 py-1 bg-blue-500 text-white rounded-full text-xs font-bold">
                1
              </div>
            </div>
            {userRoles.rms ? (
              <form onSubmit={handlerSubmitRMSsupply} className="flex gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <select
                  className="w-full pl-12 pr-10 py-3 border-2 border-blue-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg bg-white appearance-none cursor-pointer"
                  onChange={handlerChangeRMSId}
                  value={rmsId}
                  required
                >
                  <option value="">Select a material...</option>
                  {getMedicinesForStage('Ordered').map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      ID: {medicine.id} - {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              <button
                type="submit"
                className="px-8 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-semibold hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Supply
              </button>
            </form>
            ) : (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                <p className="text-red-700 font-semibold">
                  {userRoles.rms 
                    ? `You are registered as ${Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. Only Raw Material Suppliers can perform this action.`
                    : 'You must register as a Raw Material Supplier to perform this action. Go to Register Roles page.'}
                </p>
              </div>
            )}
          </div>

          {/* Step 2: Manufacturing */}
          <div className={`rounded-2xl shadow-xl p-6 border-l-4 ${
            userRoles.man 
              ? 'bg-gradient-to-br from-green-50 to-green-100 border-green-500' 
              : 'bg-gray-100 border-gray-300 opacity-60'
          }`}>
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-green-500 rounded-xl flex items-center justify-center mr-4 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </div>
              <div className="flex-1">
                <h5 className="text-xl font-bold text-gray-800">
                  Step 2: Manufacture
                </h5>
                <p className="text-sm text-gray-600 mt-1">Only a registered Manufacturer can perform this step</p>
                {Object.keys(userRoles).length > 0 && !userRoles.man && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are registered as {Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. You cannot perform this action.
                  </p>
                )}
                {Object.keys(userRoles).length === 0 && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are not registered. Please register as a Manufacturer first.
                  </p>
                )}
              </div>
              <div className="px-3 py-1 bg-green-500 text-white rounded-full text-xs font-bold">
                2
              </div>
            </div>
            {userRoles.man ? (
              <form onSubmit={handlerSubmitManufacturing} className="flex gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <select
                  className="w-full pl-12 pr-10 py-3 border-2 border-green-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-lg bg-white appearance-none cursor-pointer"
                  onChange={handlerChangeManId}
                  value={manId}
                  required
                >
                  <option value="">Select a material...</option>
                  {getMedicinesForStage('Raw Material').map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      ID: {medicine.id} - {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              <button
                type="submit"
                className="px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl font-semibold hover:from-green-600 hover:to-green-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Manufacture
              </button>
            </form>
            ) : (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                <p className="text-red-700 font-semibold">
                  {userRoles.man 
                    ? `You are registered as ${Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. Only Manufacturers can perform this action.`
                    : 'You must register as a Manufacturer to perform this action. Go to Register Roles page.'}
                </p>
              </div>
            )}
          </div>

          {/* Step 3: Distribute */}
          <div className={`rounded-2xl shadow-xl p-6 border-l-4 ${
            userRoles.dis 
              ? 'bg-gradient-to-br from-purple-50 to-purple-100 border-purple-500' 
              : 'bg-gray-100 border-gray-300 opacity-60'
          }`}> 
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-purple-500 rounded-xl flex items-center justify-center mr-4 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <div className="flex-1">
                <h5 className="text-xl font-bold text-gray-800">
                  Step 3: Distribute
                </h5>
                <p className="text-sm text-gray-600 mt-1">Only a registered Distributor can perform this step</p>
                {Object.keys(userRoles).length > 0 && !userRoles.dis && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are registered as {Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. You cannot perform this action.
                  </p>
                )}
                {Object.keys(userRoles).length === 0 && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are not registered. Please register as a Distributor first.
                  </p>
                )}
              </div>
              <div className="px-3 py-1 bg-purple-500 text-white rounded-full text-xs font-bold">
                3
              </div>
            </div>
            {userRoles.dis ? (
              <form onSubmit={handlerSubmitDistribute} className="flex gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <select
                  className="w-full pl-12 pr-10 py-3 border-2 border-purple-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent text-lg bg-white appearance-none cursor-pointer"
                  onChange={handlerChangeDisId}
                  value={disId}
                  required
                >
                  <option value="">Select a material...</option>
                  {getMedicinesForStage('Manufacturing').map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      ID: {medicine.id} - {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              <button
                type="submit"
                className="px-8 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-semibold hover:from-purple-600 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Distribute
              </button>
            </form>
            ) : (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                <p className="text-red-700 font-semibold">
                  {userRoles.dis 
                    ? `You are registered as ${Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. Only Distributors can perform this action.`
                    : 'You must register as a Distributor to perform this action. Go to Register Roles page.'}
                </p>
              </div>
            )}
          </div>

          {/* Step 4: Retail */}
          <div className={`rounded-2xl shadow-xl p-6 border-l-4 ${
            userRoles.ret 
              ? 'bg-gradient-to-br from-orange-50 to-orange-100 border-orange-500' 
              : 'bg-gray-100 border-gray-300 opacity-60'
          }`}> 
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-orange-500 rounded-xl flex items-center justify-center mr-4 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <div className="flex-1">
                <h5 className="text-xl font-bold text-gray-800">
                  Step 4: Retail
                </h5>
                <p className="text-sm text-gray-600 mt-1">Only a registered Retailer can perform this step</p>
                {Object.keys(userRoles).length > 0 && !userRoles.ret && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are registered as {Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. You cannot perform this action.
                  </p>
                )}
                {Object.keys(userRoles).length === 0 && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are not registered. Please register as a Retailer first.
                  </p>
                )}
              </div>
              <div className="px-3 py-1 bg-orange-500 text-white rounded-full text-xs font-bold">
                4
              </div>
            </div>
            {userRoles.ret ? (
              <form onSubmit={handlerSubmitRetail} className="flex gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <select
                  className="w-full pl-12 pr-10 py-3 border-2 border-orange-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent text-lg bg-white appearance-none cursor-pointer"
                  onChange={handlerChangeRetId}
                  value={retId}
                  required
                >
                  <option value="">Select a material...</option>
                  {getMedicinesForStage('Distribution').map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      ID: {medicine.id} - {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              <button
                type="submit"
                className="px-8 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl font-semibold hover:from-orange-600 hover:to-orange-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Retail
              </button>
            </form>
            ) : (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                <p className="text-red-700 font-semibold">
                  {userRoles.ret 
                    ? `You are registered as ${Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. Only Retailers can perform this action.`
                    : 'You must register as a Retailer to perform this action. Go to Register Roles page.'}
                </p>
              </div>
            )}
          </div>

          {/* Step 5: Sold */}
          <div className={`rounded-2xl shadow-xl p-6 border-l-4 ${
            userRoles.ret 
              ? 'bg-gradient-to-br from-red-50 to-pink-100 border-red-500' 
              : 'bg-gray-100 border-gray-300 opacity-60'
          }`}> 
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-red-500 rounded-xl flex items-center justify-center mr-4 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex-1">
                <h5 className="text-xl font-bold text-gray-800">
                  Step 5: Mark as Sold
                </h5>
                <p className="text-sm text-gray-600 mt-1">Only a registered Retailer can perform this step</p>
                {Object.keys(userRoles).length > 0 && !userRoles.ret && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are registered as {Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. You cannot perform this action.
                  </p>
                )}
                {Object.keys(userRoles).length === 0 && (
                  <p className="text-sm text-red-600 mt-2 font-semibold">
                    ⚠️ You are not registered. Please register as a Retailer first.
                  </p>
                )}
              </div>
              <div className="px-3 py-1 bg-red-500 text-white rounded-full text-xs font-bold">
                5
              </div>
            </div>
            {userRoles.ret ? (
              <form onSubmit={handlerSubmitSold} className="flex gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <select
                  className="w-full pl-12 pr-10 py-3 border-2 border-red-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg bg-white appearance-none cursor-pointer"
                  onChange={handlerChangeSoldId}
                  value={soldId}
                  required
                >
                  <option value="">Select a material...</option>
                  {getMedicinesForStage('Retail').map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      ID: {medicine.id} - {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              <button
                type="submit"
                className="px-8 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl font-semibold hover:from-red-600 hover:to-red-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Mark as Sold
              </button>
            </form>
            ) : (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                <p className="text-red-700 font-semibold">
                  {userRoles.ret 
                    ? `You are registered as ${Object.keys(userRoles).map((k) => roleLabel(k)).join(', ')}. Only Retailers can perform this action.`
                    : 'You must register as a Retailer to perform this action. Go to Register Roles page.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
