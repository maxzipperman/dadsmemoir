-- Seed prompts for Dad's Memoirs
-- Run this after schema.sql

-- Family History
INSERT INTO public.prompts (category, prompt_text) VALUES
('Family History', 'What do you know about your grandparents? Where did they come from and what were their lives like?'),
('Family History', 'Describe a typical family gathering from your childhood. Who was there and what did you do?'),
('Family History', 'What family traditions were most important to you growing up?'),
('Family History', 'Tell the story of how your parents met.'),
('Family History', 'What did your family do for holidays when you were young?'),
('Family History', 'Describe the home you grew up in. What did it look like, smell like, feel like?'),
('Family History', 'What stories did your parents or grandparents tell you about "the old days"?'),
('Family History', 'What family recipes have been passed down? Who made them best?'),
('Family History', 'Were there any family secrets that were revealed later in life?'),
('Family History', 'What values did your family instill in you that you still carry today?'),
('Family History', 'Describe your family''s immigration story, if applicable.'),
('Family History', 'What was your family''s relationship with religion or faith?');

-- Career
INSERT INTO public.prompts (category, prompt_text) VALUES
('Career', 'What was your very first job? How much did you earn and what did you learn?'),
('Career', 'Describe a mentor who shaped your professional life.'),
('Career', 'What was the proudest moment of your career?'),
('Career', 'Tell about a time you failed at work and what you learned from it.'),
('Career', 'How did you decide what career path to follow?'),
('Career', 'What was the hardest decision you ever had to make at work?'),
('Career', 'Describe the coworkers who became lifelong friends.'),
('Career', 'How did technology change your work over the years?'),
('Career', 'What advice would you give to someone starting in your field today?'),
('Career', 'What accomplishment at work are you most proud of?'),
('Career', 'Describe a typical workday in the prime of your career.'),
('Career', 'What did retirement feel like after so many years of working?');

-- Life Lessons
INSERT INTO public.prompts (category, prompt_text) VALUES
('Life Lessons', 'What is the most important lesson life has taught you?'),
('Life Lessons', 'Describe a mistake that turned out to be a blessing in disguise.'),
('Life Lessons', 'What do you wish you had known at age 25?'),
('Life Lessons', 'What advice would you give to your grandchildren about living a good life?'),
('Life Lessons', 'What does success mean to you, and has that definition changed over time?'),
('Life Lessons', 'Describe a time when you had to be brave.'),
('Life Lessons', 'What has marriage or partnership taught you about love?'),
('Life Lessons', 'How do you handle difficult times? What gets you through?'),
('Life Lessons', 'What do you believe happens after we die?'),
('Life Lessons', 'If you could go back and change one decision, would you? Which one?'),
('Life Lessons', 'What does it mean to be a good person?'),
('Life Lessons', 'What have your children taught you about life?');

-- Decades: 1950s
INSERT INTO public.prompts (category, prompt_text) VALUES
('1950s', 'What do you remember about the 1950s? What was daily life like?'),
('1950s', 'What music, movies, or TV shows do you remember from the 1950s?'),
('1950s', 'What was school like in the 1950s?'),
('1950s', 'What did kids do for fun in the 1950s before video games and internet?'),
('1950s', 'Do you remember the fear of polio or getting vaccinated?'),
('1950s', 'What did your neighborhood look like in the 1950s?'),
('1950s', 'What were your favorite toys or games in the 1950s?'),
('1950s', 'What do you remember about Eisenhower''s presidency?'),
('1950s', 'How did your family get news and information in the 1950s?'),
('1950s', 'What was the first TV your family owned? What did you watch?');

-- Decades: 1960s
INSERT INTO public.prompts (category, prompt_text) VALUES
('1960s', 'Where were you when JFK was assassinated? How did it affect you?'),
('1960s', 'What do you remember about the civil rights movement?'),
('1960s', 'Did the Vietnam War affect you or your family directly?'),
('1960s', 'What was the music scene like? Did you go to any concerts?'),
('1960s', 'What do you remember about the moon landing in 1969?'),
('1960s', 'How did the 1960s change America, in your view?'),
('1960s', 'What was dating like in the 1960s?'),
('1960s', 'Did you participate in any protests or social movements?'),
('1960s', 'What fashions and trends do you remember from the 1960s?'),
('1960s', 'How did the assassinations of MLK and RFK affect you?');

-- Decades: 1970s
INSERT INTO public.prompts (category, prompt_text) VALUES
('1970s', 'What do you remember about Watergate and Nixon''s resignation?'),
('1970s', 'How did the oil crisis and gas lines affect your daily life?'),
('1970s', 'What music defined the 1970s for you?'),
('1970s', 'What was your life like in the 1970s? Where did you live, what did you do?'),
('1970s', 'Do you remember the bicentennial celebration in 1976?'),
('1970s', 'What movies or TV shows from the 1970s stick with you?'),
('1970s', 'How did you feel about the end of the Vietnam War?'),
('1970s', 'What was fashion like in the 1970s? Did you have bell-bottoms?'),
('1970s', 'What technology changed your life in the 1970s?'),
('1970s', 'What was inflation like in the late 1970s? How did you cope?');

-- Decades: 1980s
INSERT INTO public.prompts (category, prompt_text) VALUES
('1980s', 'What do you remember about the Reagan years?'),
('1980s', 'How did personal computers change your work or home life?'),
('1980s', 'What music, movies, or TV defined the 1980s for you?'),
('1980s', 'Do you remember where you were when the Challenger exploded?'),
('1980s', 'What was family life like in the 1980s?'),
('1980s', 'How did you experience the end of the Cold War?'),
('1980s', 'What was the AIDS crisis like to witness? Did it affect people you knew?'),
('1980s', 'What new technologies amazed you in the 1980s?'),
('1980s', 'What fashions and trends do you remember from the 1980s?'),
('1980s', 'How did your career evolve during the 1980s?');

-- Decades: 1990s
INSERT INTO public.prompts (category, prompt_text) VALUES
('1990s', 'What do you remember about the fall of the Soviet Union?'),
('1990s', 'How did the internet first enter your life?'),
('1990s', 'What was family life like in the 1990s?'),
('1990s', 'Do you remember the O.J. Simpson trial? What did you think?'),
('1990s', 'What music, movies, or TV shows defined the 1990s for you?'),
('1990s', 'How did cell phones change communication for you?'),
('1990s', 'What do you remember about the Clinton years?'),
('1990s', 'Were you worried about Y2K? Did you prepare?'),
('1990s', 'How did your work change with new technology in the 1990s?'),
('1990s', 'What was different about raising kids or grandkids in the 1990s?');

-- Decades: 2000s
INSERT INTO public.prompts (category, prompt_text) VALUES
('2000s', 'Where were you on September 11, 2001? How did that day change you?'),
('2000s', 'How did the wars in Iraq and Afghanistan affect your view of America?'),
('2000s', 'When did you first get a smartphone? How did it change your life?'),
('2000s', 'What do you remember about the 2008 financial crisis?'),
('2000s', 'How did you adapt to email, texting, and digital communication?'),
('2000s', 'What was it like watching your children become adults?'),
('2000s', 'How did social media enter your life?'),
('2000s', 'What do you remember about Hurricane Katrina?'),
('2000s', 'How did the election of Barack Obama feel to you?'),
('2000s', 'What music, movies, or events defined the 2000s for you?');

-- Decades: 2010s
INSERT INTO public.prompts (category, prompt_text) VALUES
('2010s', 'How has being a grandparent shaped this decade for you?'),
('2010s', 'What technology from the 2010s still amazes you?'),
('2010s', 'How did you stay connected with family in the 2010s?'),
('2010s', 'What political or social changes concerned or encouraged you in the 2010s?'),
('2010s', 'How did you spend your retirement years in the 2010s?'),
('2010s', 'What health challenges have you faced, and how did you handle them?'),
('2010s', 'What travel or adventures did you have in the 2010s?'),
('2010s', 'How has the world changed in ways you never expected?'),
('2010s', 'What brings you joy in your daily life now?'),
('2010s', 'What do you want your grandchildren to know about this era?');

-- Decades: 2020s
INSERT INTO public.prompts (category, prompt_text) VALUES
('2020s', 'How did you experience the COVID-19 pandemic?'),
('2020s', 'What was isolation and lockdown like for you?'),
('2020s', 'How did video calls change how you connect with family?'),
('2020s', 'What has surprised you about the 2020s so far?'),
('2020s', 'How do you feel about the pace of change in the world today?'),
('2020s', 'What worries you most about the future?'),
('2020s', 'What gives you hope for the future?'),
('2020s', 'How have your daily routines changed in recent years?'),
('2020s', 'What legacy do you want to leave behind?'),
('2020s', 'What message do you want future generations to remember?');

-- Parents
INSERT INTO public.prompts (category, prompt_text) VALUES
('Parents', 'Describe your mother. What was she like as a person?'),
('Parents', 'Describe your father. What was he like as a person?'),
('Parents', 'What did your parents do for a living?'),
('Parents', 'What is your happiest memory with your mother?'),
('Parents', 'What is your happiest memory with your father?'),
('Parents', 'How did your parents discipline you? What did you learn from it?'),
('Parents', 'What did your parents teach you about money?'),
('Parents', 'How did your parents show love to each other?'),
('Parents', 'What do you wish you had asked your parents before they passed?'),
('Parents', 'In what ways are you like your parents? In what ways are you different?'),
('Parents', 'What sacrifices did your parents make for you?'),
('Parents', 'How did you feel when your parents passed away?');

-- Siblings
INSERT INTO public.prompts (category, prompt_text) VALUES
('Siblings', 'Describe your siblings and your relationships with them growing up.'),
('Siblings', 'What is your favorite memory with a sibling?'),
('Siblings', 'What did you fight about with your siblings as kids?'),
('Siblings', 'How have your relationships with siblings changed over the years?'),
('Siblings', 'What did your siblings teach you about life?'),
('Siblings', 'Were you the oldest, youngest, or middle child? How did that shape you?'),
('Siblings', 'What adventures did you have with your siblings?'),
('Siblings', 'How did you and your siblings take care of your aging parents?'),
('Siblings', 'What family dynamics existed between you and your siblings?'),
('Siblings', 'If you''re an only child, how did that shape your childhood?'),
('Siblings', 'What do you appreciate most about your siblings now?'),
('Siblings', 'What secrets did you share with your siblings?');

-- Philosophy
INSERT INTO public.prompts (category, prompt_text) VALUES
('Philosophy', 'What do you believe is the meaning of life?'),
('Philosophy', 'Do you believe in God? How has your faith evolved over time?'),
('Philosophy', 'What do you think happens after death?'),
('Philosophy', 'How do you define a life well-lived?'),
('Philosophy', 'What moral principles guide your decisions?'),
('Philosophy', 'Do you believe people are fundamentally good or bad?'),
('Philosophy', 'What role has luck played in your life versus hard work?'),
('Philosophy', 'How do you find peace and contentment?'),
('Philosophy', 'What books or ideas have most influenced your worldview?'),
('Philosophy', 'If you could ask God one question, what would it be?'),
('Philosophy', 'How do you deal with suffering and injustice in the world?'),
('Philosophy', 'What wisdom would you share with the world if everyone would listen?');

-- Politics
INSERT INTO public.prompts (category, prompt_text) VALUES
('Politics', 'How have your political views changed over your lifetime?'),
('Politics', 'Which president do you most admire and why?'),
('Politics', 'What political event affected you most personally?'),
('Politics', 'How do you decide who to vote for?'),
('Politics', 'What political cause do you feel most strongly about?'),
('Politics', 'Have you ever been involved in political campaigns or activism?'),
('Politics', 'What do you think about how politics has changed over the decades?'),
('Politics', 'How did military service (yours or others'') shape your political views?'),
('Politics', 'What concerns you most about politics today?'),
('Politics', 'What gives you hope about America''s future?'),
('Politics', 'How did your family discuss politics when you were growing up?'),
('Politics', 'What do you wish young people understood about civic duty?');

-- Sports (with basketball and football emphasis)
INSERT INTO public.prompts (category, prompt_text) VALUES
('Sports', 'What is your earliest memory of watching or playing sports?'),
('Sports', 'Who was your favorite athlete growing up and why?'),
('Sports', 'Did you play any sports in high school or college? Tell us about it.'),
('Sports', 'Describe the most memorable game you ever watched.'),
('Sports', 'Do you remember watching Wilt Chamberlain score 100 points in 1962?'),
('Sports', 'What was it like watching the NFL-AFL merger and the first Super Bowls?'),
('Sports', 'Who was the greatest basketball player you ever saw play?'),
('Sports', 'What do you remember about the 1969 Miracle Mets or "Broadway Joe" Namath?'),
('Sports', 'How did Magic vs. Bird change basketball in the 1980s?'),
('Sports', 'What was it like watching Michael Jordan''s career unfold?'),
('Sports', 'What''s your favorite Super Bowl memory?'),
('Sports', 'How has football changed from when you first started watching?'),
('Sports', 'Did you ever attend a professional game in person? Describe the experience.'),
('Sports', 'What sports rivalries meant the most to you?'),
('Sports', 'How did you share your love of sports with your children?');
