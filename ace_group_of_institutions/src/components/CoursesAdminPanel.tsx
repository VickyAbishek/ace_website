'use client'
import React, { useState } from 'react'
import { coursesData as initialCoursesData } from './CoursesGrid'

type Course = typeof initialCoursesData[number]

export default function CoursesAdminPanel() {
  const [courses, setCourses] = useState<Course[]>(initialCoursesData)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [editCourse, setEditCourse] = useState<Partial<Course> | null>(null)

  // Handle input changes for editing
  const handleEditChange = (field: keyof Course, value: any) => {
    setEditCourse((prev) => ({ ...prev, [field]: value }))
  }

  // Save changes to course
  const handleSave = () => {
    if (selectedIdx !== null && editCourse) {
      const updated = [...courses]
      updated[selectedIdx] = { ...updated[selectedIdx], ...editCourse } as Course
      setCourses(updated)
      setEditCourse(null)
      setSelectedIdx(null)
    }
  }

  // Add new course
  const handleAdd = () => {
    setCourses([
      ...courses,
      {
        title: '',
        category: '',
        description: '',
        nextBatch: '',
        duration: '',
        icon: '',
        mode: 'Offline',
        aboutExam: '',
        courseDetails: '',
        batches: [],
        features: [],
      },
    ])
    setSelectedIdx(courses.length)
    setEditCourse({
      title: '',
      category: '',
      description: '',
      nextBatch: '',
      duration: '',
      icon: '',
      mode: 'Offline',
      aboutExam: '',
      courseDetails: '',
      batches: [],
      features: [],
    })
  }

  // Remove course
  const handleRemove = (idx: number) => {
    if (window.confirm('Are you sure you want to delete this course?')) {
      setCourses(courses.filter((_, i) => i !== idx))
      setEditCourse(null)
      setSelectedIdx(null)
    }
  }

  // Edit course
  const handleEdit = (idx: number) => {
    setSelectedIdx(idx)
    setEditCourse({ ...courses[idx] })
  }

  // Cancel editing
  const handleCancel = () => {
    setEditCourse(null)
    setSelectedIdx(null)
  }

  // Handle batch editing
  const handleBatchChange = (batchIdx: number, field: string, value: string) => {
    setEditCourse((prev) => ({
      ...prev,
      batches: prev?.batches
        ? prev.batches.map((b: any, i: number) =>
            i === batchIdx ? { ...b, [field]: value } : b
          )
        : [],
    }))
  }

  // Add batch
  const handleAddBatch = () => {
    setEditCourse((prev) => ({
      ...prev,
      batches: [...(prev?.batches || []), { name: '', startDate: '', timing: '', duration: '' }],
    }))
  }

  // Remove batch
  const handleRemoveBatch = (batchIdx: number) => {
    setEditCourse((prev) => ({
      ...prev,
      batches: prev?.batches?.filter((_: any, i: number) => i !== batchIdx) || [],
    }))
  }

  // Handle feature editing
  const handleFeatureChange = (featureIdx: number, value: string) => {
    setEditCourse((prev) => ({
      ...prev,
      features: prev?.features
        ? prev.features.map((f: string, i: number) => (i === featureIdx ? value : f))
        : [],
    }))
  }

  // Add feature
  const handleAddFeature = () => {
    setEditCourse((prev) => ({
      ...prev,
      features: [...(prev?.features || []), ''],
    }))
  }

  // Remove feature
  const handleRemoveFeature = (featureIdx: number) => {
    setEditCourse((prev) => ({
      ...prev,
      features: prev?.features?.filter((_: any, i: number) => i !== featureIdx) || [],
    }))
  }

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <h1 className="text-3xl font-bold mb-6">Courses Admin Panel</h1>
      <button
        className="mb-6 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        onClick={handleAdd}
      >
        + Add New Course
      </button>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-2">Courses List</h2>
          <ul className="bg-white rounded shadow divide-y">
            {courses.map((course, idx) => (
              <li key={idx} className="flex items-center justify-between px-4 py-3">
                <span>
                  <span className="mr-2 text-2xl">{course.icon}</span>
                  <span className="font-semibold">{course.title}</span>
                  <span className="ml-2 text-xs bg-gray-100 px-2 py-1 rounded">{course.category}</span>
                </span>
                <span>
                  <button
                    className="text-blue-600 hover:underline mr-2"
                    onClick={() => handleEdit(idx)}
                  >
                    Edit
                  </button>
                  <button
                    className="text-red-600 hover:underline"
                    onClick={() => handleRemove(idx)}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
        {editCourse && (
          <div>
            <h2 className="text-xl font-semibold mb-2">{selectedIdx !== null && courses[selectedIdx]?.title ? 'Edit Course' : 'Add Course'}</h2>
            <div className="bg-white rounded shadow p-4 space-y-3">
              <div>
                <label className="block font-medium">Title</label>
                <input
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.title || ''}
                  onChange={e => handleEditChange('title', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Category</label>
                <input
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.category || ''}
                  onChange={e => handleEditChange('category', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Description</label>
                <textarea
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.description || ''}
                  onChange={e => handleEditChange('description', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Next Batch</label>
                <input
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.nextBatch || ''}
                  onChange={e => handleEditChange('nextBatch', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Duration</label>
                <input
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.duration || ''}
                  onChange={e => handleEditChange('duration', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Icon (Emoji)</label>
                <input
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.icon || ''}
                  onChange={e => handleEditChange('icon', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Mode</label>
                <select
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.mode || 'Offline'}
                  onChange={e => handleEditChange('mode', e.target.value)}
                >
                  <option value="Offline">Offline</option>
                  <option value="Online">Online</option>
                </select>
              </div>
              <div>
                <label className="block font-medium">About the Exam</label>
                <textarea
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.aboutExam || ''}
                  onChange={e => handleEditChange('aboutExam', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Course Details</label>
                <textarea
                  className="w-full border px-2 py-1 rounded"
                  value={editCourse.courseDetails || ''}
                  onChange={e => handleEditChange('courseDetails', e.target.value)}
                />
              </div>
              <div>
                <label className="block font-medium">Batches</label>
                <div className="space-y-2">
                  {(editCourse.batches || []).map((batch: any, batchIdx: number) => (
                    <div key={batchIdx} className="flex gap-2 items-center">
                      <input
                        className="border px-1 py-1 rounded w-1/4"
                        placeholder="Name"
                        value={batch.name}
                        onChange={e => handleBatchChange(batchIdx, 'name', e.target.value)}
                      />
                      <input
                        className="border px-1 py-1 rounded w-1/4"
                        placeholder="Start Date"
                        value={batch.startDate}
                        onChange={e => handleBatchChange(batchIdx, 'startDate', e.target.value)}
                      />
                      <input
                        className="border px-1 py-1 rounded w-1/4"
                        placeholder="Timing"
                        value={batch.timing}
                        onChange={e => handleBatchChange(batchIdx, 'timing', e.target.value)}
                      />
                      <input
                        className="border px-1 py-1 rounded w-1/4"
                        placeholder="Duration"
                        value={batch.duration}
                        onChange={e => handleBatchChange(batchIdx, 'duration', e.target.value)}
                      />
                      <button
                        className="text-red-500 ml-2"
                        onClick={() => handleRemoveBatch(batchIdx)}
                        type="button"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    className="mt-1 px-2 py-1 bg-blue-100 text-blue-700 rounded"
                    onClick={handleAddBatch}
                    type="button"
                  >
                    + Add Batch
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-medium">Features</label>
                <div className="space-y-2">
                  {(editCourse.features || []).map((feature: string, featureIdx: number) => (
                    <div key={featureIdx} className="flex gap-2 items-center">
                      <input
                        className="border px-1 py-1 rounded w-full"
                        placeholder="Feature"
                        value={feature}
                        onChange={e => handleFeatureChange(featureIdx, e.target.value)}
                      />
                      <button
                        className="text-red-500 ml-2"
                        onClick={() => handleRemoveFeature(featureIdx)}
                        type="button"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    className="mt-1 px-2 py-1 bg-blue-100 text-blue-700 rounded"
                    onClick={handleAddFeature}
                    type="button"
                  >
                    + Add Feature
                  </button>
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                  onClick={handleSave}
                  type="button"
                >
                  Save
                </button>
                <button
                  className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400"
                  onClick={handleCancel}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-2">Export JSON</h2>
        <textarea
          className="w-full border rounded p-2 text-xs"
          rows={10}
          value={JSON.stringify(courses, null, 2)}
          readOnly
        />
      </div>
    </div>
  )
}
