/* ============================================
   CREW SYNC SYSTEM
   Automatically syncs staff and cast from post-data.json
   ============================================ */

class CrewSyncManager {
    constructor() {
        this.STORAGE_KEY = 'tadb_crew_data';
        this.postsData = [];
    }

    // Load posts from post-data.json
    async loadPostsFromJSON() {
        try {
            const response = await fetch('post-data.json');
            if (!response.ok) {
                throw new Error('Failed to load post-data.json');
            }
            const data = await response.json();
            
            // Check if it's an array or single object
            if (Array.isArray(data)) {
                this.postsData = data;
            } else {
                // Single post object, wrap in array
                this.postsData = [data];
            }
            
            console.log('✓ Loaded posts from JSON:', this.postsData.length);
            return this.postsData;
        } catch (error) {
            console.error('Error loading post-data.json:', error);
            return [];
        }
    }

    // Sync posts data to crew
    async syncFromPosts() {
        const posts = await this.loadPostsFromJSON();
        
        if (!posts || posts.length === 0) {
            console.log('No posts found to sync');
            return [];
        }

        const crewData = this.extractCrewFromPosts(posts);
        this.saveCrewData(crewData);
        console.log('✓ Crew data synced from posts:', crewData.length, 'artists');
        return crewData;
    }

    // Extract crew data from all posts
    extractCrewFromPosts(posts) {
        const artistsMap = new Map();

        posts.forEach(post => {
            // Get cast array - check both castSection.cast and direct cast
            const castArray = post.castSection?.cast || post.cast || [];
            
            // Process Cast
            if (Array.isArray(castArray) && castArray.length > 0) {
                castArray.forEach(castMember => {
                    const artistId = castMember.artistId || castMember.voiceActor || castMember.actorName;
                    const artistName = castMember.voiceActor || castMember.actorName;
                    const artistImage = castMember.actorImage;
                    
                    if (!artistId || !artistName) return;

                    if (!artistsMap.has(artistId)) {
                        artistsMap.set(artistId, {
                            id: artistId,
                            name: artistName,
                            type: 'Voice Artist',
                            image: artistImage,
                            dubbedCharacters: [],
                            staffWorks: []
                        });
                    }

                    const artist = artistsMap.get(artistId);
                    
                    // Add dubbed character
                    artist.dubbedCharacters.push({
                        characterName: castMember.characterName,
                        animeTitle: post.cardInfo?.title || post.title || 'Unknown',
                        characterImage: castMember.characterImage || castMember.cardImage,
                        platform: castMember.platform,
                        seasonDetails: castMember.seasonDetails || []
                    });
                });
            }

            // Get staff array - check both staffSection.staff and direct staff
            const staffArray = post.staffSection?.staff || post.staff || [];
            
            // Process Staff
            if (Array.isArray(staffArray) && staffArray.length > 0) {
                staffArray.forEach(staffMember => {
                    const artistId = staffMember.artistId || staffMember.name;
                    const artistName = staffMember.name;
                    const artistImage = staffMember.image;
                    
                    if (!artistId || !artistName) return;

                    if (!artistsMap.has(artistId)) {
                        artistsMap.set(artistId, {
                            id: artistId,
                            name: artistName,
                            type: staffMember.type || 'Staff',
                            image: artistImage,
                            dubbedCharacters: [],
                            staffWorks: []
                        });
                    }

                    const artist = artistsMap.get(artistId);
                    
                    // Add staff work
                    artist.staffWorks.push({
                        role: staffMember.role,
                        animeTitle: post.cardInfo?.title || post.title || 'Unknown',
                        platform: staffMember.platform,
                        seasonDetails: staffMember.seasonDetails || []
                    });
                });
            }
        });

        return Array.from(artistsMap.values());
    }

    // Save crew data to localStorage
    saveCrewData(crewData) {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(crewData));
        } catch (e) {
            console.error('Error saving crew data:', e);
        }
    }

    // Load crew data from localStorage
    loadCrewData() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error loading crew data:', e);
            return [];
        }
    }

    // Get artist by ID
    getArtistById(artistId) {
        const crewData = this.loadCrewData();
        return crewData.find(artist => artist.id === artistId);
    }

    // Search artists
    searchArtists(query) {
        const crewData = this.loadCrewData();
        const lowerQuery = query.toLowerCase();
        
        return crewData.filter(artist => {
            // Search in name
            if (artist.name.toLowerCase().includes(lowerQuery)) return true;
            
            // Search in dubbed characters
            if (artist.dubbedCharacters.some(char => 
                char.characterName.toLowerCase().includes(lowerQuery) ||
                char.animeTitle.toLowerCase().includes(lowerQuery)
            )) return true;
            
            // Search in staff works
            if (artist.staffWorks.some(work => 
                work.role.toLowerCase().includes(lowerQuery) ||
                work.animeTitle.toLowerCase().includes(lowerQuery)
            )) return true;
            
            return false;
        });
    }
}

// Initialize sync manager
const crewSync = new CrewSyncManager();

// Auto-sync when page loads
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🔄 Auto-syncing crew data from post-data.json...');
    await crewSync.syncFromPosts();
    
    // Trigger custom event to notify crew.js that sync is complete
    window.dispatchEvent(new Event('crewSyncComplete'));
});

// Expose globally
window.crewSync = crewSync;
