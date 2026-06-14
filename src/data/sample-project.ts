import type {
  MediaProject,
  JobState,
  TranscriptSegment,
  QaMessage,
  ExtractedItem,
} from '@/lib/workbench/types'

const transcript: TranscriptSegment[] = [
  {
    "id": "seg-01",
    "startMs": 2260,
    "endMs": 13220,
    "text": "For years, lasers have been a hallmark of science fiction, yet much of our technology"
  },
  {
    "id": "seg-02",
    "startMs": 13220,
    "endMs": 15060,
    "text": "today depends on them."
  },
  {
    "id": "seg-03",
    "startMs": 15060,
    "endMs": 22780,
    "text": "Range finding devices, optical communications, and of course, barcode scanners."
  },
  {
    "id": "seg-04",
    "startMs": 22780,
    "endMs": 26180,
    "text": "The unique characteristics of laser light make all these things possible."
  },
  {
    "id": "seg-05",
    "startMs": 26180,
    "endMs": 31180,
    "text": "However, it's used by eye surgeons to reattach retinas, highlights them all."
  },
  {
    "id": "seg-06",
    "startMs": 31180,
    "endMs": 35300,
    "text": "Injury can cause the eyes' retina to peel away from the tissue supporting it."
  },
  {
    "id": "seg-07",
    "startMs": 35300,
    "endMs": 39940,
    "text": "Without rapid treatment, the entire retina can become detached, causing blindness."
  },
  {
    "id": "seg-08",
    "startMs": 39940,
    "endMs": 43980,
    "text": "Tissues use green laser light of nearly a single wavelength because that color passes"
  },
  {
    "id": "seg-09",
    "startMs": 43980,
    "endMs": 48140,
    "text": "through the eyes lens and vitreous humor without being strongly absorbed and thus without"
  },
  {
    "id": "seg-10",
    "startMs": 48140,
    "endMs": 49640,
    "text": "causing damage."
  },
  {
    "id": "seg-11",
    "startMs": 49640,
    "endMs": 54180,
    "text": "The laser beam then strikes the retina where the tissue strongly absorbs that light using"
  },
  {
    "id": "seg-12",
    "startMs": 54180,
    "endMs": 58300,
    "text": "the high intensity light to weld the detached retina back into place."
  },
  {
    "id": "seg-13",
    "startMs": 58300,
    "endMs": 61940,
    "text": "The beam's narrowness allows the surgeon to affect only the area of the retina that"
  },
  {
    "id": "seg-14",
    "startMs": 61940,
    "endMs": 66100,
    "text": "needs to be repaired areas as small as 30 microns."
  },
  {
    "id": "seg-15",
    "startMs": 66100,
    "endMs": 70480,
    "text": "How a laser creates light with these three characteristics is a tour de force of engineering."
  },
  {
    "id": "seg-16",
    "startMs": 70480,
    "endMs": 72280,
    "text": "Let me show you."
  },
  {
    "id": "seg-17",
    "startMs": 72280,
    "endMs": 77820,
    "text": "Any glow in the dark toy can illustrate the basic principles of creating laser light."
  },
  {
    "id": "seg-18",
    "startMs": 77820,
    "endMs": 82440,
    "text": "This glows because the zinc copper based compound coating the inside can absorb energy"
  },
  {
    "id": "seg-19",
    "startMs": 82440,
    "endMs": 85600,
    "text": "from a light source and then later radiated as light."
  },
  {
    "id": "seg-20",
    "startMs": 85600,
    "endMs": 89600,
    "text": "The light provides energy to electrons in the coating, promoting them to higher energy"
  },
  {
    "id": "seg-21",
    "startMs": 89600,
    "endMs": 90600,
    "text": "levels."
  },
  {
    "id": "seg-22",
    "startMs": 90600,
    "endMs": 94320,
    "text": "Once the light is off, these electrons slowly lose their added energy and return"
  },
  {
    "id": "seg-23",
    "startMs": 94320,
    "endMs": 96540,
    "text": "to their lower energy ground states."
  },
  {
    "id": "seg-24",
    "startMs": 96540,
    "endMs": 99040,
    "text": "The energy lost is given off his light."
  },
  {
    "id": "seg-25",
    "startMs": 99040,
    "endMs": 102000,
    "text": "A close related phenomenon lies at the heart of a laser."
  },
  {
    "id": "seg-26",
    "startMs": 102000,
    "endMs": 106440,
    "text": "Let me tell you about the engineering and the very first laser based on ruby."
  },
  {
    "id": "seg-27",
    "startMs": 106440,
    "endMs": 110560,
    "text": "Here I have a tiny piece of ruby and some red colored glass beads."
  },
  {
    "id": "seg-28",
    "startMs": 110560,
    "endMs": 115600,
    "text": "When I shine the blue light on the glass beads nothing much happens but shine it on the"
  },
  {
    "id": "seg-29",
    "startMs": 115600,
    "endMs": 118120,
    "text": "ruby and it glows red."
  },
  {
    "id": "seg-30",
    "startMs": 118120,
    "endMs": 121480,
    "text": "Unlike the glow in the dark ball the light appears immediately and when I shut off"
  },
  {
    "id": "seg-31",
    "startMs": 121480,
    "endMs": 123520,
    "text": "the blue light it disappears."
  },
  {
    "id": "seg-32",
    "startMs": 123520,
    "endMs": 128360,
    "text": "In 1960, Ted and Mayman demonstrated the first laser by taking a cylinder of ruby and"
  },
  {
    "id": "seg-33",
    "startMs": 128360,
    "endMs": 132520,
    "text": "surrounding with a xenon arc flash lamp used in aerial photography."
  },
  {
    "id": "seg-34",
    "startMs": 132520,
    "endMs": 135640,
    "text": "An intense burst of light from the lamp initiates lazing."
  },
  {
    "id": "seg-35",
    "startMs": 135640,
    "endMs": 138760,
    "text": "To see how it works, let's look at what happens with a weaker lamp."
  },
  {
    "id": "seg-36",
    "startMs": 138760,
    "endMs": 142600,
    "text": "A flash would promote a few electrons from the ground state to an excited state."
  },
  {
    "id": "seg-37",
    "startMs": 142600,
    "endMs": 146720,
    "text": "They'd lose a bit of energy, fall to a lower energy state without emitting light,"
  },
  {
    "id": "seg-38",
    "startMs": 146720,
    "endMs": 150680,
    "text": "and then drop from there to the ground state giving off a burst of light."
  },
  {
    "id": "seg-39",
    "startMs": 150680,
    "endMs": 155320,
    "text": "The light produced would be incoherent light, a spectrum of colors and intensities, just"
  },
  {
    "id": "seg-40",
    "startMs": 155320,
    "endMs": 158440,
    "text": "as my small laser made the ruby sphere glow."
  },
  {
    "id": "seg-41",
    "startMs": 158440,
    "endMs": 161680,
    "text": "To create a laser takes an extremely powerful lamp."
  },
  {
    "id": "seg-42",
    "startMs": 161680,
    "endMs": 166280,
    "text": "In the ruby laser, repeated flashes, called pumping, make something amazing happen."
  },
  {
    "id": "seg-43",
    "startMs": 166280,
    "endMs": 170080,
    "text": "They supply so much energy that a population inversion occurs."
  },
  {
    "id": "seg-44",
    "startMs": 170080,
    "endMs": 173800,
    "text": "Here, more electrons in the energy level just above the ground state than in the"
  },
  {
    "id": "seg-45",
    "startMs": 173800,
    "endMs": 175400,
    "text": "ground state."
  },
  {
    "id": "seg-46",
    "startMs": 175400,
    "endMs": 179120,
    "text": "Electrons from a population inversion returning to the ground state release light that"
  },
  {
    "id": "seg-47",
    "startMs": 179120,
    "endMs": 181960,
    "text": "It starts an avalanche called stimulated emission."
  },
  {
    "id": "seg-48",
    "startMs": 181960,
    "endMs": 187080,
    "text": "The photon produced when an electron decays induces other excited electrons to simultaneously"
  },
  {
    "id": "seg-49",
    "startMs": 187080,
    "endMs": 190640,
    "text": "decay and release nearly identical photons."
  },
  {
    "id": "seg-50",
    "startMs": 190640,
    "endMs": 194320,
    "text": "That creates coherent light, meaning that the crests and troughs of every light wave"
  },
  {
    "id": "seg-51",
    "startMs": 194320,
    "endMs": 195960,
    "text": "and the beam match up."
  },
  {
    "id": "seg-52",
    "startMs": 195960,
    "endMs": 200160,
    "text": "Now at this point we have coherent light, but not yet the other two properties of"
  },
  {
    "id": "seg-53",
    "startMs": 200160,
    "endMs": 201320,
    "text": "laser light."
  },
  {
    "id": "seg-54",
    "startMs": 201320,
    "endMs": 205560,
    "text": "To get a narrow beam with all the light rays parallel and have a nearly single wavelength"
  },
  {
    "id": "seg-55",
    "startMs": 205560,
    "endMs": 208080,
    "text": "requires an addition to the ruby rod."
  },
  {
    "id": "seg-56",
    "startMs": 208080,
    "endMs": 212040,
    "text": "Mayman silvered the ends to reflect the light within the ruby cylinder."
  },
  {
    "id": "seg-57",
    "startMs": 212040,
    "endMs": 215960,
    "text": "He made the two ends of the rod astonishingly parallel to each other."
  },
  {
    "id": "seg-58",
    "startMs": 215960,
    "endMs": 222400,
    "text": "From top to bottom, the distance between these two mirrors differs by no more than 200 nanometers."
  },
  {
    "id": "seg-59",
    "startMs": 222400,
    "endMs": 224680,
    "text": "Inside this resonant cavity, two things happen."
  },
  {
    "id": "seg-60",
    "startMs": 224680,
    "endMs": 228480,
    "text": "First, any light rays that don't line up with the axis eventually just exit out"
  },
  {
    "id": "seg-61",
    "startMs": 228480,
    "endMs": 230240,
    "text": "the side of the cylinder."
  },
  {
    "id": "seg-62",
    "startMs": 230240,
    "endMs": 235160,
    "text": "And the light parallel to the axis becomes intensified and narrowed in wavelength."
  },
  {
    "id": "seg-63",
    "startMs": 235160,
    "endMs": 238860,
    "text": "The mirror ends create a standing wave, which means only light of particular wavelengths"
  },
  {
    "id": "seg-64",
    "startMs": 238860,
    "endMs": 241040,
    "text": "can exist inside the cavity."
  },
  {
    "id": "seg-65",
    "startMs": 241040,
    "endMs": 245600,
    "text": "By choosing the rod length correctly, we can get the nearly single wavelength of a light"
  },
  {
    "id": "seg-66",
    "startMs": 245600,
    "endMs": 247520,
    "text": "characteristic of a laser."
  },
  {
    "id": "seg-67",
    "startMs": 247520,
    "endMs": 252040,
    "text": "A small hole in one of the mirrors or a partially silvered mirror allows the light to escape"
  },
  {
    "id": "seg-68",
    "startMs": 252040,
    "endMs": 254480,
    "text": "creating the familiar beam."
  },
  {
    "id": "seg-69",
    "startMs": 254480,
    "endMs": 259440,
    "text": "Since the first ruby laser was created, lasers have become easy and cheap to manufacture."
  },
  {
    "id": "seg-70",
    "startMs": 259440,
    "endMs": 263920,
    "text": "For instance, this laser pointer uses a semiconductor diode to produce light."
  },
  {
    "id": "seg-71",
    "startMs": 263920,
    "endMs": 268400,
    "text": "Although many innovations and improvements have occurred since 1960, the essential principles"
  },
  {
    "id": "seg-72",
    "startMs": 268400,
    "endMs": 269400,
    "text": "are the same."
  },
  {
    "id": "seg-73",
    "startMs": 269400,
    "endMs": 271560,
    "text": "I'm Bill Hammack, the Engineer Guy."
  },
  {
    "id": "seg-74",
    "startMs": 271560,
    "endMs": 276280,
    "text": "This video is based on a chapter in the book Eight Amazing Engineering Stories."
  },
  {
    "id": "seg-75",
    "startMs": 276280,
    "endMs": 279040,
    "text": "The chapter features more information about this subject."
  },
  {
    "id": "seg-76",
    "startMs": 279040,
    "endMs": 280800,
    "text": "Learn more about the book at the address below."
  }
]

const jobState: JobState = {
  "status": "completed",
  "progress": 100
}

const chapters = [
  {
    "id": "ch-01",
    "title": "Lasers in the Real World",
    "startMs": 2260,
    "endMs": 66000,
    "summary": "From science fiction to barcode scanners and eye surgery — why laser light’s unique properties matter."
  },
  {
    "id": "ch-02",
    "title": "Light, Energy Levels, and Ruby",
    "startMs": 66100,
    "endMs": 102000,
    "summary": "Glow-in-the-dark toys illustrate electron excitation; ruby glows red under blue light unlike ordinary glass."
  },
  {
    "id": "ch-03",
    "title": "The First Ruby Laser",
    "startMs": 102000,
    "endMs": 175000,
    "summary": "Ted Maiman’s 1960 ruby laser, xenon flash pumping, and how intense pumping creates a population inversion."
  },
  {
    "id": "ch-04",
    "title": "Stimulated Emission and the Cavity",
    "startMs": 175400,
    "endMs": 248000,
    "summary": "Coherent light from stimulated emission; parallel mirrors form a resonant cavity for a narrow, single-wavelength beam."
  },
  {
    "id": "ch-05",
    "title": "From Ruby Rods to Laser Pointers",
    "startMs": 252040,
    "endMs": 280800,
    "summary": "Modern semiconductor diode lasers and Bill Hammack’s closing note on Eight Amazing Engineering Stories."
  }
]

const qaMessages: QaMessage[] = [
  {
    "id": "qa-01",
    "role": "user",
    "content": "Why do eye surgeons use green laser light to repair a detached retina?",
    "timestamp": 1700000000000
  },
  {
    "id": "qa-02",
    "role": "assistant",
    "content": {
      "kind": "blocks",
      "blocks": [
        {
          "kind": "paragraph",
          "text": "Green laser light is used because its wavelength passes through the lens and vitreous humor without being strongly absorbed, so it does not damage tissue on the way in. At the retina, the tissue absorbs the light and the high-intensity beam welds the detached area back in place.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-08",
                "startMs": 39940,
                "endMs": 43980,
                "text": "Tissues use green laser light of nearly a single wavelength because that color passes"
              },
              {
                "segmentId": "seg-10",
                "startMs": 48140,
                "endMs": 49640,
                "text": "causing damage."
              },
              {
                "segmentId": "seg-11",
                "startMs": 49640,
                "endMs": 54180,
                "text": "The laser beam then strikes the retina where the tissue strongly absorbs that light using"
              },
              {
                "segmentId": "seg-12",
                "startMs": 54180,
                "endMs": 58300,
                "text": "the high intensity light to weld the detached retina back into place."
              }
            ]
          }
        },
        {
          "kind": "quote",
          "text": "Tissues use green laser light of nearly a single wavelength because that color passes through the eyes lens and vitreous humor without being strongly absorbed and thus without causing damage.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-08",
                "startMs": 39940,
                "endMs": 43980,
                "text": "Tissues use green laser light of nearly a single wavelength because that color passes"
              },
              {
                "segmentId": "seg-10",
                "startMs": 48140,
                "endMs": 49640,
                "text": "causing damage."
              }
            ]
          }
        },
        {
          "kind": "list",
          "items": [
            "Green light passes through the eye with little absorption along the path",
            "The retina strongly absorbs the light to weld detached tissue",
            "The beam is narrow enough to target areas as small as 30 microns"
          ],
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-11",
                "startMs": 49640,
                "endMs": 54180,
                "text": "The laser beam then strikes the retina where the tissue strongly absorbs that light using"
              },
              {
                "segmentId": "seg-12",
                "startMs": 54180,
                "endMs": 58300,
                "text": "the high intensity light to weld the detached retina back into place."
              },
              {
                "segmentId": "seg-14",
                "startMs": 61940,
                "endMs": 66100,
                "text": "needs to be repaired areas as small as 30 microns."
              }
            ]
          }
        }
      ],
      "citations": {
        "ranges": [
          {
            "segmentId": "seg-08",
            "startMs": 39940,
            "endMs": 43980,
            "text": "Tissues use green laser light of nearly a single wavelength because that color passes"
          },
          {
            "segmentId": "seg-10",
            "startMs": 48140,
            "endMs": 49640,
            "text": "causing damage."
          },
          {
            "segmentId": "seg-11",
            "startMs": 49640,
            "endMs": 54180,
            "text": "The laser beam then strikes the retina where the tissue strongly absorbs that light using"
          },
          {
            "segmentId": "seg-12",
            "startMs": 54180,
            "endMs": 58300,
            "text": "the high intensity light to weld the detached retina back into place."
          },
          {
            "segmentId": "seg-14",
            "startMs": 61940,
            "endMs": 66100,
            "text": "needs to be repaired areas as small as 30 microns."
          }
        ]
      }
    },
    "timestamp": 1700000001000
  },
  {
    "id": "qa-03",
    "role": "user",
    "content": "What is a population inversion and why does it matter for a laser?",
    "timestamp": 1700000002000
  },
  {
    "id": "qa-04",
    "role": "assistant",
    "content": {
      "kind": "blocks",
      "blocks": [
        {
          "kind": "paragraph",
          "text": "Repeated high-energy flashes from the pump lamp supply enough energy that more electrons sit in an excited level than in the ground state — a population inversion. When those electrons return to the ground state, the light they release triggers stimulated emission.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-42",
                "startMs": 161680,
                "endMs": 166280,
                "text": "In the ruby laser, repeated flashes, called pumping, make something amazing happen."
              },
              {
                "segmentId": "seg-43",
                "startMs": 166280,
                "endMs": 170080,
                "text": "They supply so much energy that a population inversion occurs."
              },
              {
                "segmentId": "seg-46",
                "startMs": 175400,
                "endMs": 179120,
                "text": "Electrons from a population inversion returning to the ground state release light that"
              }
            ]
          }
        },
        {
          "kind": "quote",
          "text": "They supply so much energy that a population inversion occurs.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-43",
                "startMs": 166280,
                "endMs": 170080,
                "text": "They supply so much energy that a population inversion occurs."
              }
            ]
          }
        },
        {
          "kind": "list",
          "items": [
            "Pumping pushes electrons into excited states",
            "A population inversion means more electrons above ground state than in it",
            "Returning electrons release light that starts an avalanche of stimulated emission"
          ],
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-42",
                "startMs": 161680,
                "endMs": 166280,
                "text": "In the ruby laser, repeated flashes, called pumping, make something amazing happen."
              },
              {
                "segmentId": "seg-43",
                "startMs": 166280,
                "endMs": 170080,
                "text": "They supply so much energy that a population inversion occurs."
              },
              {
                "segmentId": "seg-47",
                "startMs": 179120,
                "endMs": 181960,
                "text": "It starts an avalanche called stimulated emission."
              }
            ]
          }
        }
      ],
      "citations": {
        "ranges": [
          {
            "segmentId": "seg-42",
            "startMs": 161680,
            "endMs": 166280,
            "text": "In the ruby laser, repeated flashes, called pumping, make something amazing happen."
          },
          {
            "segmentId": "seg-43",
            "startMs": 166280,
            "endMs": 170080,
            "text": "They supply so much energy that a population inversion occurs."
          },
          {
            "segmentId": "seg-46",
            "startMs": 175400,
            "endMs": 179120,
            "text": "Electrons from a population inversion returning to the ground state release light that"
          },
          {
            "segmentId": "seg-47",
            "startMs": 179120,
            "endMs": 181960,
            "text": "It starts an avalanche called stimulated emission."
          }
        ]
      }
    },
    "timestamp": 1700000003000
  },
  {
    "id": "qa-05",
    "role": "user",
    "content": "How do the mirrors on the ruby rod create a narrow laser beam?",
    "timestamp": 1700000004000
  },
  {
    "id": "qa-06",
    "role": "assistant",
    "content": {
      "kind": "blocks",
      "blocks": [
        {
          "kind": "paragraph",
          "text": "Silvered, nearly parallel ends form a resonant cavity. Misaligned rays exit through the sides while aligned light is intensified and narrowed in wavelength. A small hole or partially silvered mirror lets the beam escape.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-56",
                "startMs": 208080,
                "endMs": 212040,
                "text": "Mayman silvered the ends to reflect the light within the ruby cylinder."
              },
              {
                "segmentId": "seg-60",
                "startMs": 224680,
                "endMs": 228480,
                "text": "First, any light rays that don't line up with the axis eventually just exit out"
              },
              {
                "segmentId": "seg-62",
                "startMs": 230240,
                "endMs": 235160,
                "text": "And the light parallel to the axis becomes intensified and narrowed in wavelength."
              }
            ]
          }
        },
        {
          "kind": "quote",
          "text": "Mayman silvered the ends to reflect the light within the ruby cylinder. He made the two ends of the rod astonishingly parallel to each other.",
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-56",
                "startMs": 208080,
                "endMs": 212040,
                "text": "Mayman silvered the ends to reflect the light within the ruby cylinder."
              }
            ]
          }
        },
        {
          "kind": "list",
          "items": [
            "Parallel mirrors create a standing wave that selects particular wavelengths",
            "Off-axis light exits through the sides of the rod",
            "A partially silvered mirror or small hole releases the familiar beam"
          ],
          "citations": {
            "ranges": [
              {
                "segmentId": "seg-62",
                "startMs": 230240,
                "endMs": 235160,
                "text": "And the light parallel to the axis becomes intensified and narrowed in wavelength."
              },
              {
                "segmentId": "seg-67",
                "startMs": 247520,
                "endMs": 252040,
                "text": "A small hole in one of the mirrors or a partially silvered mirror allows the light to escape"
              },
              {
                "segmentId": "seg-68",
                "startMs": 252040,
                "endMs": 254480,
                "text": "creating the familiar beam."
              }
            ]
          }
        }
      ],
      "citations": {
        "ranges": [
          {
            "segmentId": "seg-56",
            "startMs": 208080,
            "endMs": 212040,
            "text": "Mayman silvered the ends to reflect the light within the ruby cylinder."
          },
          {
            "segmentId": "seg-60",
            "startMs": 224680,
            "endMs": 228480,
            "text": "First, any light rays that don't line up with the axis eventually just exit out"
          },
          {
            "segmentId": "seg-62",
            "startMs": 230240,
            "endMs": 235160,
            "text": "And the light parallel to the axis becomes intensified and narrowed in wavelength."
          },
          {
            "segmentId": "seg-67",
            "startMs": 247520,
            "endMs": 252040,
            "text": "A small hole in one of the mirrors or a partially silvered mirror allows the light to escape"
          },
          {
            "segmentId": "seg-68",
            "startMs": 252040,
            "endMs": 254480,
            "text": "creating the familiar beam."
          }
        ]
      }
    },
    "timestamp": 1700000005000
  }
]

const extractedItems: ExtractedItem[] = [
  {
    "id": "item-01",
    "type": "insight",
    "title": "Why surgeons use green laser light",
    "content": "Tissues use green laser light of nearly a single wavelength because that color passes",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-08",
          "startMs": 39940,
          "endMs": 43980,
          "text": "Tissues use green laser light of nearly a single wavelength because that color passes"
        }
      ]
    },
    "timestamp": 39940,
    "reviewStatus": "pending"
  },
  {
    "id": "item-02",
    "type": "quote",
    "title": "\"A tour de force of engineering\"",
    "content": "How a laser creates light with these three characteristics is a tour de force of engineering.",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-15",
          "startMs": 66100,
          "endMs": 70480,
          "text": "How a laser creates light with these three characteristics is a tour de force of engineering."
        }
      ]
    },
    "timestamp": 66100,
    "reviewStatus": "pending"
  },
  {
    "id": "item-03",
    "type": "key_moment",
    "title": "Maiman’s first ruby laser (1960)",
    "content": "In 1960, Ted and Mayman demonstrated the first laser by taking a cylinder of ruby and",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-32",
          "startMs": 123520,
          "endMs": 128360,
          "text": "In 1960, Ted and Mayman demonstrated the first laser by taking a cylinder of ruby and"
        }
      ]
    },
    "timestamp": 123520,
    "reviewStatus": "pending"
  },
  {
    "id": "item-04",
    "type": "insight",
    "title": "Population inversion explained",
    "content": "They supply so much energy that a population inversion occurs.",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-43",
          "startMs": 166280,
          "endMs": 170080,
          "text": "They supply so much energy that a population inversion occurs."
        }
      ]
    },
    "timestamp": 166280,
    "reviewStatus": "pending"
  },
  {
    "id": "item-05",
    "type": "quote",
    "title": "\"Stimulated emission avalanche\"",
    "content": "It starts an avalanche called stimulated emission.",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-47",
          "startMs": 179120,
          "endMs": 181960,
          "text": "It starts an avalanche called stimulated emission."
        }
      ]
    },
    "timestamp": 179120,
    "reviewStatus": "pending"
  },
  {
    "id": "item-06",
    "type": "insight",
    "title": "Mirrors create the laser beam",
    "content": "A small hole in one of the mirrors or a partially silvered mirror allows the light to escape",
    "citations": {
      "ranges": [
        {
          "segmentId": "seg-67",
          "startMs": 247520,
          "endMs": 252040,
          "text": "A small hole in one of the mirrors or a partially silvered mirror allows the light to escape"
        }
      ]
    },
    "timestamp": 247520,
    "reviewStatus": "pending"
  }
]

export const sampleProject: MediaProject = {
  id: "proj-demo-01",
  title: "How a Laser Works",
  description: "Bill Hammack explains how lasers create coherent, narrow, single-wavelength light — from retinal surgery to the first ruby laser and modern laser pointers.",
  durationMs: 292985,
  audioUrl: "data/projects/proj-demo-01/source/how-a-laser-works.webm",
  transcript,
  jobState,
  qaMessages,
  extractedItems,
  chapters,
}
