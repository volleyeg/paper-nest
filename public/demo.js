// Made-up lists for zoomtil.com/demo. Loaded only there, and only once the demo has its own storage.
// Outline: indent = nested inside. "# " heading, "x " finished, "* " step. After "|": day and hour (0 18 = today 6pm), ! flag, wk/mo/dy repeats.
(()=>{if(!window.ZDEMO)return;
const TEXT=`
Home
  Renovation
    Kitchen
      Cabinets
        Measure the pantry wall | 1 10
        Door samples
          Oak
          Walnut
          Painted white
        Order hinges
      Counters
        Get three quotes | 2 9 !
        Pick the edge profile
      Appliances
        Fridge
          Check the door swing
          Book the delivery | 5 13
        Dishwasher
        Range hood
    Main bath
      Tile
        Floor sample
        Shower niche
      Plumbing
        Call the plumber | -1 11
        Move the drain
    Permits
      x Submit drawings
      Follow up with the city | 3 9
  Repairs
    Dripping tap | 0 18
    Squeaky stair
    Garage door sensor
  Cleaning
    Vacuum | 0 17 wk
    Windows
    Change furnace filter | 6 9 mo
Work
  # This week
  Quarterly deck | 1 10 !
    * Pull the numbers
    * Draft the story
    * Rehearse
  Review hiring plan | 0 15
  Projects
    Harbour tower
      Concept
        Massing options
        Sun study
        Client feedback
          Lobby feels small
          More daylight on level 2
      Schematic
        Core layout
        Elevator count
      Consultants
        Structure
        Mechanical
    Library refit
      Site survey | 4 9
      Furniture
        Reading chairs
        Study tables
          Large
          Small
    Studio move
      Floor plan
      IT checklist
        Servers
        Phones
        Printers
  # Later
  Update portfolio
  Expense report | -2 17
Personal
  Renew passport | -3 12 !
    * New photo
    * Fill in the form
    * Mail it
  Documents
    Driver's licence | 12 9
    Will
    Insurance cards
  Call the bank | 1 9
  x Cancel old gym
  Birthday list
    Family
      Mom
      Dad
    Friends
      Close
      Work
Health
  Appointments
    Dentist | 6 14
    Eye exam
    Physio | 2 8 wk
  Vitamins | 0 8 dy
  Habits
    Morning
      Stretch
      Water
    Evening
      Read
      No phone after ten
  Questions for the doctor
Italy trip
  Bookings
    Flights
      x Outbound
      x Return
      Choose seats | 2 20
    Hotels
      Rome
        x Three nights near the river
        Ask about late check-in
      Florence
        Compare two places | 1 19
          Hotel by the bridge
          Flat with a terrace
      Coast
        Still looking
    Trains
      Rome to Florence
      Florence to the coast
  Packing
    Clothes
      Linen shirts
      Good walking shoes
      Swimwear
    Tech
      Adapters
      Chargers
      Headphones
    Papers
      Passports
      Insurance
  Places to eat
    Rome
      Pasta place in the old town
      Gelato
    Florence
      Market lunch
  Days
    Day 1
      Land
      Walk to the river
    Day 2
      Museum tickets | 7 9
      Dinner
    Day 3
      Day trip
Groceries
  # Produce
  Lemons
  Spinach
  Tomatoes
  # Pantry
  Olive oil
  Rice
  Coffee | 0 12
  Costco run
    Paper towels
    Batteries
    Salmon
Kids
  School
    Permission slip | 0 9 !
    Science fair
      Pick a topic
      Volcano
        Baking soda
        Paint
      Poster board
    Teacher gifts
  Soccer
    Snacks for Saturday | 3 8
    New cleats
  Birthday party
    Guest list
      Class
      Cousins
      Neighbours
    Food
      Cake
        Chocolate
        Candles
      Pizza
    Games
Money
  Bills
    Hydro | -1 17 mo
    Phone | 4 12 mo
    Insurance | 9 12 mo
  Taxes
    Receipts
      Medical
      Donations
      Office
    Send to accountant | 14 17
  Savings
    Trip fund
    Emergency fund
Garden
  Spring
    Seeds
      Tomatoes
      Basil
      Peppers
    Beds
      Add compost
      Fix the edge boards
  Lawn
    Aerate
    Mow | 2 10 wk
  Wish list
    Lemon tree
    Rain barrel
Cottage
  Opening
    Water
      Prime the pump
      Check for leaks
    Dock
      Rollers
      Bumpers
      Ladder
    Propane | 8 10
  Closing
    Drain the lines
    Mouse traps
  Projects
    Deck
      Sand
      Stain
        Pick a colour
        Buy brushes
    Bunkie
      Bunk beds
      Lights
Car
  Oil change | -4 9
  Winter tires
  Trip kit
    First aid
    Blanket
Books
  Reading now
    Chapter notes
  Next
    Fiction
      The long one
      The short one
    History
  Book club
    Pick for March
    Host dinner | 10 18
Recipes
  Weeknight
    Tacos
      Chicken
      Fish
    Stir fry
  Slow
    Ragu
    Bread
      Starter | 0 20 dy
      Flour types
  Baking
    Lemon cake
Gifts
  Holidays
    Parents
      Photo book | 1 12 !
    Kids
      Lego
      Skates
    Host gifts
  Birthdays
    March
    July
Fitness
  Plan
    Monday
      Squat
      Press
    Wednesday
      Row
      Deadlift
    Friday
      Long run | 2 7 wk
  Gear
    Shoes
    Bands
Side project
  App ideas
    Zoom out further
      How far
      What to show
    Widgets
      Small
      Large
  Bugs
    Fixed
      x Button too small
    Open
      Slow on old phones
  Launch
    Website
      Copy
      Screenshots
    Testers
      Invite five friends | 3 16
Music
  Learn
    Chords
      Open
      Barre
    Song for the party | 5 19
  Concerts
    Spring tickets
Dog
  Vet | 7 11
  Food
  Training
    Sit
    Stay
      Ten seconds
      A minute
Community
  Street party
    Permit
    Tables
      Borrow four
      Rent two
    Music
  Food drive | 11 10
Someday
  Learn
    Sailing
      Knots
      Weather
    Italian
      Basics
      Ordering food
  Go
    Japan
      Cities
        Tokyo
        Kyoto
      Nature
        Hot springs
    Iceland
  Make
    Dining table
      Wood
      Legs
`;
const iso=(d,h)=>{const x=new Date();x.setDate(x.getDate()+d);const p=n=>String(n).padStart(2,'0');return `${x.getFullYear()}-${p(x.getMonth()+1)}-${p(x.getDate())}T${p(h)}:00`},REP={wk:'weekly',mo:'monthly',dy:'daily'};
const root={k:[]},st=[root];
TEXT.split('\n').forEach(line=>{if(!line.trim())return;const lv=(line.length-line.trimStart().length)/2,[a,b]=line.trim().split('|').map(s=>s.trim());
 const par=st[lv];st.length=lv+1;if(a.startsWith('* ')){(par.sub=par.sub||[]).push({t:a.slice(2)});return}
 const n={t:a};if(a.startsWith('# ')){n.t=a.slice(2);n.hd=true}if(a.startsWith('x ')){n.t=a.slice(2);n.done=true;n.doneAt=Date.now()-864e5}
 if(b){const q=b.split(' ');n.due=iso(+q[0],+q[1]);if(q.includes('!'))n.flag=true;const r=q.find(z=>REP[z]);if(r)n.repeat=REP[r]}
 (par.k=par.k||[]).push(n);st.push(n)});
// something with things inside it is a list, not a task
const fix=(n,i)=>{if(n.k){delete n.due;delete n.flag;delete n.repeat;n.k.forEach(fix)}};root.k.forEach((n,i)=>{n.k=n.k||[];n.pal=i%6;fix(n)});
window.ZDEMO.lists=root.k})();
